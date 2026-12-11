import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { useEffect, useId, useRef } from 'react'
import type { Link } from '../api/links'
import type { SaleView } from '../api/volunteerApi'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'

export type Cancellation = 'closed' | 'asking' | 'cancelling' | 'unreachable'

type Props = {
  sale: SaleView
  cancellation: Cancellation
  onConfirm: (link: Link) => void
  onKeep: () => void
}

const PAID = { CASH: 'en espèces', CARD: 'par carte' }
const SALE_MAYBE_NOT_CANCELLED =
  "Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez."

export function CancelASaleDialog({ sale, cancellation, onConfirm, onKeep }: Props) {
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
        Annuler la vente de {formatCents(sale.totalCents)} {PAID[sale.paymentMethod]} ?
      </DialogTitle>
      <DialogActions disableSpacing sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, px: 3, pb: 3 }}>
        <LinkButton variant="contained" link={sale._links.cancelASale} disabled={cancelling} onFollow={onConfirm}>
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
