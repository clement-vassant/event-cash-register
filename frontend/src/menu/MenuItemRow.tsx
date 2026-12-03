import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import type { Link } from '../api/links'
import type { MenuItemBody, MenuItemView } from '../api/organizerApi'
import { formatCents, formatCentsForInput } from '../format/euros'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'
import { visuallyHidden } from '../ui/visuallyHidden'
import { MenuItemForm, type SubmitOutcome } from './MenuItemForm'

export const CATEGORY_LABELS: Record<MenuItemView['category'], string> = { DRINK: 'Boissons', FOOD: 'Nourriture' }

const rowSx = { p: 2, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } } as const

export type RowMode = 'idle' | 'revising' | 'confirmingRemoval'

type Props = {
  item: MenuItemView
  mode: RowMode
  onRevise: (link: Link) => void
  onAskToRemove: (link: Link) => void
  onCancel: (from: Exclude<RowMode, 'idle'>) => void
  onSaveRevision: (item: MenuItemBody) => Promise<SubmitOutcome>
  onConfirmRemoval: () => Promise<SubmitOutcome>
}

export function MenuItemRow({
  item,
  mode,
  onRevise,
  onAskToRemove,
  onCancel,
  onSaveRevision,
  onConfirmRemoval,
}: Props) {
  if (mode === 'revising') {
    return (
      <Box component="li" sx={rowSx}>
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
          <Button variant="outlined" onClick={() => onCancel('revising')}>
            Annuler
          </Button>
        </MenuItemForm>
      </Box>
    )
  }
  if (mode === 'confirmingRemoval') {
    return (
      <Box component="li" sx={(theme) => ({ ...rowSx, bgcolor: (theme.vars ?? theme).palette.m3.errorContainer })}>
        <RemovalConfirmation item={item} onCancel={() => onCancel('confirmingRemoval')} onConfirm={onConfirmRemoval} />
      </Box>
    )
  }
  return (
    <Box component="li" sx={rowSx}>
      <Stack direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
        <Typography sx={{ fontWeight: 500 }}>{item.name}</Typography>
        <Typography sx={{ fontVariantNumeric: 'tabular-nums' }}>{formatCents(item.priceCents)}</Typography>
      </Stack>
      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          {CATEGORY_LABELS[item.category]}
        </Typography>
        {item.servedInCup && <Chip size="small" label="Gobelet" />}
      </Stack>
      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1, flexWrap: 'wrap' }}>
        <LinkButton
          variant="outlined"
          data-focus={`edit-${item.id}`}
          link={item._links?.reviseAMenuItem}
          onFollow={onRevise}
        >
          Modifier
          <Box component="span" sx={visuallyHidden}>
            {' '}
            {item.name}
          </Box>
        </LinkButton>
        <LinkButton
          variant="outlined"
          data-focus={`remove-${item.id}`}
          link={item._links?.removeAMenuItem}
          onFollow={onAskToRemove}
        >
          Retirer
          <Box component="span" sx={visuallyHidden}>
            {' '}
            {item.name}
          </Box>
        </LinkButton>
      </Stack>
    </Box>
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
    <Stack role="group" aria-labelledby={questionId} spacing={1}>
      <Typography id={questionId}>Retirer « {item.name} » de la carte ?</Typography>
      {serverError && <Banner tone="error">Impossible de joindre le serveur. Réessayez.</Banner>}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button variant="contained" color="error" disabled={pending} onClick={confirm}>
          {pending ? 'Retrait…' : 'Retirer'}
        </Button>
        <Button variant="outlined" ref={cancelRef} onClick={onCancel}>
          Annuler
        </Button>
      </Stack>
    </Stack>
  )
}
