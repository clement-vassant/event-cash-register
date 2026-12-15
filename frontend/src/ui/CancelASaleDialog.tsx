import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { useEffect, useId, useRef } from 'react'
import type { Link } from '../api/links'
import { formatTime } from '../format/dates'
import { formatCents } from '../format/euros'
import { Banner } from './Banner'
import { LinkButton } from './LinkButton'

export type Cancellation = 'closed' | 'asking' | 'cancelling' | 'unreachable'

type CancelledSale = { totalCents: number; paymentMethod: 'CASH' | 'CARD' }

type Props = {
  sale: CancelledSale
  link: Link | undefined
  // A sale listed among others is named by its time too; the sale just recorded needs none.
  paidAt?: string
  // Side by side on a large screen, as the other dialogs of the organizer; always stacked at the cash register.
  layout?: 'stacked' | 'responsive'
  cancellation: Cancellation
  onConfirm: (link: Link) => void
  onKeep: () => void
}

const PAID = { CASH: 'en espèces', CARD: 'par carte' }
const SALE_MAYBE_NOT_CANCELLED =
  "Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez."

const actionsLayout = {
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  responsive: {
    flexDirection: { xs: 'column', sm: 'row-reverse' },
    alignItems: { xs: 'stretch', sm: 'center' },
    justifyContent: { sm: 'flex-start' },
  },
} as const

export function CancelASaleDialog({
  sale,
  link,
  paidAt,
  layout = 'stacked',
  cancellation,
  onConfirm,
  onKeep,
}: Props) {
  const questionId = useId()
  const keepRef = useRef<HTMLButtonElement>(null)
  const cancelling = cancellation === 'cancelling'

  // The buttons were inactive during the call and lost the focus: it comes back on the choice that changes nothing.
  useEffect(() => {
    if (cancellation === 'unreachable') keepRef.current?.focus()
  }, [cancellation])

  return (
    <Dialog
      open={cancellation !== 'closed'}
      onClose={() => !cancelling && onKeep()}
      aria-labelledby={questionId}
      fullWidth
      maxWidth="xs"
    >
      {cancellation === 'unreachable' && (
        <DialogContent sx={{ pb: 0 }}>
          <Banner tone="error">{SALE_MAYBE_NOT_CANCELLED}</Banner>
        </DialogContent>
      )}
      <DialogTitle id={questionId}>
        Annuler la vente de {formatCents(sale.totalCents)} {PAID[sale.paymentMethod]}
        {paidAt !== undefined && ` de ${formatTime(new Date(paidAt))}`} ?
      </DialogTitle>
      <DialogActions disableSpacing sx={{ ...actionsLayout[layout], gap: 1, px: 3, pb: 3 }}>
        <LinkButton variant="contained" link={link} disabled={cancelling} onFollow={onConfirm}>
          {cancelling ? 'Annulation…' : 'Annuler la vente'}
        </LinkButton>
        {/* On « Garder la vente »: two taps in a row on « Annuler la vente » must not cancel a sale. */}
        <Button variant="text" autoFocus ref={keepRef} disabled={cancelling} onClick={onKeep}>
          Garder la vente
        </Button>
      </DialogActions>
    </Dialog>
  )
}
