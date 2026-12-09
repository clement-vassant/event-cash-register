import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef } from 'react'
import type { Link } from '../api/links'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'
import { RECORDING } from './PayByCard'

export type Refund = 'closed' | 'asking' | 'refunding' | 'unreachable'

export const CUP_RETURN_MAYBE_NOT_RECORDED =
  "Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez."

type Props = {
  refund: Refund
  cups: number
  cupDepositCents: number
  link: Link
  onConfirm: (link: Link) => void
  onKeepCounting: () => void
}

export function ReturnCupsDialog({ refund, cups, cupDepositCents, link, onConfirm, onKeepCounting }: Props) {
  const questionId = useId()
  const keepCountingRef = useRef<HTMLButtonElement>(null)
  const refunding = refund === 'refunding'

  // The buttons were inactive during the call and lost the focus: it comes back on the choice that changes nothing.
  useEffect(() => {
    if (refund === 'unreachable') keepCountingRef.current?.focus()
  }, [refund])

  return (
    <Dialog
      open={refund !== 'closed'}
      onClose={() => !refunding && onKeepCounting()}
      aria-labelledby={questionId}
      fullWidth
      maxWidth="xs"
    >
      {refund === 'unreachable' && (
        <DialogContent sx={{ pb: 0 }}>
          <Banner tone="error">{CUP_RETURN_MAYBE_NOT_RECORDED}</Banner>
        </DialogContent>
      )}
      <DialogTitle id={questionId}>
        Rembourser la consigne de {cups} {cups > 1 ? 'gobelets' : 'gobelet'} ?
      </DialogTitle>
      <DialogContent>
        <Typography color="text.secondary">{formatCents(cupDepositCents)} par gobelet</Typography>
      </DialogContent>
      <DialogActions disableSpacing sx={{ flexDirection: 'column', alignItems: 'stretch', gap: 1, px: 3, pb: 3 }}>
        <LinkButton variant="contained" link={link} disabled={refunding} onFollow={onConfirm}>
          {refunding ? RECORDING : 'Rembourser'}
        </LinkButton>
        {/* On « Annuler »: two taps in a row on « Rembourser la consigne » must not record a cup return. */}
        <Button variant="text" autoFocus ref={keepCountingRef} disabled={refunding} onClick={onKeepCounting}>
          Annuler
        </Button>
      </DialogActions>
    </Dialog>
  )
}
