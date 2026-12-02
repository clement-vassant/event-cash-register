import { useEffect, useRef, useState } from 'react'
import type { ApiResponse } from '../api/http'
import { organizerApi, type EventView, type MenuItemBody } from '../api/organizerApi'
import { useSessionExpired } from '../auth/session'
import { MenuItemForm, type SubmitOutcome } from './MenuItemForm'
import { MenuItemRow, type RowMode } from './MenuItemRow'
import { refusalOf } from './menuRefusals'

export type ReloadOutcome = { kind: 'reloaded'; event: EventView } | { kind: 'failed' } | { kind: 'handled' }

const NO_LONGER_REVISABLE = "La carte n'est plus modifiable : la buvette n'est plus en préparation."
const ITEM_GONE = "Cet article n'est plus sur la carte."
const RELOAD_FAILED = 'Impossible de recharger la carte. Rechargez la page.'
const CHANGED_MEANWHILE = 'La carte a été modifiée entre-temps. Vérifiez-la puis recommencez.'

type OpenRow = { id: string; mode: Exclude<RowMode, 'idle'> } | null
type FocusTarget = { selector: string } | null

type Props = {
  event: EventView
  // The menu shown is always the one the API returns: after each change, the event is read again.
  reload: () => Promise<ReloadOutcome>
}

export function MenuSection({ event, reload }: Props) {
  const sessionExpired = useSessionExpired()
  const [openRow, setOpenRow] = useState<OpenRow>(null)
  const [announcement, setAnnouncement] = useState('')
  const [regionAlert, setRegionAlert] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<FocusTarget>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const editable = event.status === 'IN_PREPARATION'

  useEffect(() => {
    if (focusTarget !== null) sectionRef.current?.querySelector<HTMLElement>(focusTarget.selector)?.focus()
  }, [focusTarget])

  function focus(selector: string) {
    setFocusTarget({ selector })
  }

  function startAction() {
    setAnnouncement('')
    setRegionAlert(null)
  }

  async function settle(
    write: () => Promise<ApiResponse>,
    onSaved: (reloaded: EventView | null) => void,
  ): Promise<SubmitOutcome> {
    startAction()
    let response: ApiResponse
    try {
      response = await write()
    } catch {
      return { kind: 'serverUnreachable' }
    }
    if (response.status >= 200 && response.status < 300) {
      const reloaded = await reloadSafely()
      if (reloaded.kind === 'failed') setRegionAlert(RELOAD_FAILED)
      onSaved(reloaded.kind === 'reloaded' ? reloaded.event : null)
      return { kind: 'saved' }
    }
    const refusal = refusalOf(response)
    switch (refusal.kind) {
      case 'fields':
      case 'serverUnreachable':
        return refusal
      case 'sessionExpired':
        sessionExpired()
        return { kind: 'handledElsewhere' }
      case 'noLongerRevisable':
        setOpenRow(null)
        setRegionAlert(NO_LONGER_REVISABLE)
        await reloadSafely()
        focus('#menu-title')
        return { kind: 'handledElsewhere' }
      case 'changedMeanwhile':
        setOpenRow(null)
        setRegionAlert(CHANGED_MEANWHILE)
        await reloadSafely()
        return { kind: 'handledElsewhere' }
      case 'itemGone':
        setOpenRow(null)
        setRegionAlert(ITEM_GONE)
        await reloadSafely()
        return { kind: 'handledElsewhere' }
      case 'eventGone':
        await reloadSafely()
        return { kind: 'handledElsewhere' }
    }
  }

  async function reloadSafely(): Promise<ReloadOutcome> {
    try {
      return await reload()
    } catch {
      return { kind: 'failed' }
    }
  }

  function nameIn(reloaded: EventView | null, id: string, fallback: string) {
    return reloaded?.menu.find((item) => item.id === id)?.name ?? fallback
  }

  function add(item: MenuItemBody) {
    let addedId: string | undefined
    return settle(
      async () => {
        const response = await organizerApi.addAMenuItem(event.id, item)
        addedId = (response.body as { id?: string } | null)?.id
        return response
      },
      (reloaded) => {
        if (reloaded !== null) setAnnouncement(`« ${nameIn(reloaded, addedId ?? '', item.name)} » ajouté à la carte.`)
      },
    )
  }

  function revise(id: string, item: MenuItemBody) {
    return settle(
      () => organizerApi.reviseAMenuItem(event.id, id, item),
      (reloaded) => {
        setOpenRow(null)
        if (reloaded !== null) setAnnouncement(`« ${nameIn(reloaded, id, item.name)} » corrigé.`)
        focus(`[data-focus="edit-${id}"]`)
      },
    )
  }

  function remove(id: string, name: string) {
    return settle(
      () => organizerApi.removeAMenuItem(event.id, id),
      (reloaded) => {
        setOpenRow(null)
        if (reloaded !== null) setAnnouncement(`« ${name} » retiré de la carte.`)
        focus('#menu-title')
      },
    )
  }

  function open(id: string, mode: Exclude<RowMode, 'idle'>) {
    startAction()
    setOpenRow({ id, mode })
  }

  function cancel(id: string, from: Exclude<RowMode, 'idle'>) {
    setOpenRow(null)
    focus(`[data-focus="${from === 'revising' ? 'edit' : 'remove'}-${id}"]`)
  }

  return (
    <section ref={sectionRef} aria-labelledby="menu-title" className="menu">
      <h2 id="menu-title" tabIndex={-1}>
        Carte
      </h2>
      {regionAlert !== null && (
        <p role="alert" className="alert">
          {regionAlert}
        </p>
      )}
      <p role="status" className={announcement === '' ? 'visually-hidden' : 'notice'}>
        {announcement}
      </p>
      {event.menu.length === 0 ? (
        <p>Aucun article sur la carte pour l'instant.</p>
      ) : (
        <ul aria-label="Articles de la carte" className="menu-items">
          {event.menu.map((item) => (
            <MenuItemRow
              key={item.id}
              item={item}
              editable={editable}
              showSoldOut={!editable}
              mode={editable && openRow?.id === item.id ? openRow.mode : 'idle'}
              onRevise={() => open(item.id, 'revising')}
              onAskToRemove={() => open(item.id, 'confirmingRemoval')}
              onCancel={(from) => cancel(item.id, from)}
              onSaveRevision={(revised) => revise(item.id, revised)}
              onConfirmRemoval={() => remove(item.id, item.name)}
            />
          ))}
        </ul>
      )}
      {editable && (
        <MenuItemForm
          idPrefix="new-item"
          title={{ id: 'add-menu-item-title', text: 'Ajouter un article' }}
          initialValues={{ name: '', category: 'DRINK', price: '', servedInCup: false }}
          submitLabel="Ajouter à la carte"
          pendingLabel="Ajout…"
          afterSave="clearNameAndPrice"
          onSubmit={add}
        />
      )}
    </section>
  )
}
