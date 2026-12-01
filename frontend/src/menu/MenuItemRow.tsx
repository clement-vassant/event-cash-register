import { useEffect, useRef, useState } from 'react'
import type { MenuItemBody, MenuItemView } from '../api/organizerApi'
import { formatCents, formatCentsForInput } from '../format/euros'
import { MenuItemForm, type SubmitOutcome } from './MenuItemForm'

export const CATEGORY_LABELS: Record<MenuItemView['category'], string> = { DRINK: 'Boissons', FOOD: 'Nourriture' }

export type RowMode = 'idle' | 'revising' | 'confirmingRemoval'

type Props = {
  item: MenuItemView
  editable: boolean
  showSoldOut: boolean
  mode: RowMode
  onRevise: () => void
  onAskToRemove: () => void
  onCancel: (from: Exclude<RowMode, 'idle'>) => void
  onSaveRevision: (item: MenuItemBody) => Promise<SubmitOutcome>
  onConfirmRemoval: () => Promise<SubmitOutcome>
}

export function MenuItemRow({
  item,
  editable,
  showSoldOut,
  mode,
  onRevise,
  onAskToRemove,
  onCancel,
  onSaveRevision,
  onConfirmRemoval,
}: Props) {
  if (mode === 'revising') {
    return (
      <li className="menu-item menu-item--open">
        <MenuItemForm
          idPrefix={`item-${item.id}`}
          ariaLabel={`Corriger ${item.name}`}
          initialValues={{
            name: item.name,
            category: item.category,
            price: formatCentsForInput(item.priceCents),
            servedInCup: item.servedInCup,
          }}
          submitLabel="Enregistrer"
          pendingLabel="Enregistrement…"
          afterSave="nothing"
          focusNameOnMount
          onSubmit={onSaveRevision}
        >
          <button type="button" className="secondary" onClick={() => onCancel('revising')}>
            Annuler
          </button>
        </MenuItemForm>
      </li>
    )
  }
  if (mode === 'confirmingRemoval') {
    return (
      <li className="menu-item menu-item--removing">
        <RemovalConfirmation item={item} onCancel={() => onCancel('confirmingRemoval')} onConfirm={onConfirmRemoval} />
      </li>
    )
  }
  return (
    <li className="menu-item">
      <div className="menu-item-main">
        <span className="menu-item-name">{item.name}</span>
        <span className="menu-item-price">{formatCents(item.priceCents)}</span>
      </div>
      <div className="menu-item-tags">
        <span>{CATEGORY_LABELS[item.category]}</span>
        {item.servedInCup && <span className="tag tag--cup">Gobelet</span>}
        {showSoldOut && item.soldOut && <span className="tag tag--sold-out">En rupture</span>}
      </div>
      {editable && (
        <div className="menu-item-actions">
          <button type="button" className="secondary" data-focus={`edit-${item.id}`} onClick={onRevise}>
            Modifier<span className="visually-hidden"> {item.name}</span>
          </button>
          <button type="button" className="secondary" data-focus={`remove-${item.id}`} onClick={onAskToRemove}>
            Retirer<span className="visually-hidden"> {item.name}</span>
          </button>
        </div>
      )}
    </li>
  )
}

function RemovalConfirmation({
  item,
  onCancel,
  onConfirm,
}: {
  item: MenuItemView
  onCancel: () => void
  onConfirm: () => Promise<SubmitOutcome>
}) {
  const [pending, setPending] = useState(false)
  const [serverError, setServerError] = useState(false)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const questionId = `item-${item.id}-remove-question`

  useEffect(() => cancelRef.current?.focus(), [])

  async function confirm() {
    setServerError(false)
    setPending(true)
    const outcome = await onConfirm()
    setPending(false)
    if (outcome.kind === 'serverUnreachable' || outcome.kind === 'fields') setServerError(true)
  }

  return (
    <div role="group" aria-labelledby={questionId} className="removal">
      <p id={questionId}>Retirer « {item.name} » de la carte ?</p>
      {serverError && (
        <p role="alert" className="alert">
          Impossible de joindre le serveur. Réessayez.
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="danger" disabled={pending} onClick={confirm}>
          {pending ? 'Retrait…' : 'Retirer'}
        </button>
        <button type="button" className="secondary" ref={cancelRef} onClick={onCancel}>
          Annuler
        </button>
      </div>
    </div>
  )
}
