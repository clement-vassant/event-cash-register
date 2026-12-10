import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import { useEffect, useId, useRef, useState } from 'react'
import type { Link } from '../api/links'
import type { EventView } from '../api/organizerApi'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'

const CLOSE_THE_STAND = 'Clôturer la buvette'

export type StandClosingOutcome = 'settled' | 'serverUnreachable'

type Closing = 'asking' | 'closing' | 'unreachable'

// The dialog keeps the link it was opened with, the one its confirmation follows.
type Asked = { link: Link; closing: Closing; settled: boolean }

type Props = {
  event: EventView
  onStart: () => void
  onConfirm: (link: Link) => Promise<StandClosingOutcome>
  // Called once the dialog has let go of the focus, after the event was read again.
  onSettled: () => void
}

export function CloseTheStand({ event, onStart, onConfirm, onSettled }: Props) {
  const questionId = useId()
  const [asked, setAsked] = useState<Asked | null>(null)
  const [open, setOpen] = useState(false)
  const keepRef = useRef<HTMLButtonElement>(null)
  const closing = asked?.closing === 'closing'

  // The buttons were inactive during the call and lost the focus: it comes back on the choice that changes nothing.
  useEffect(() => {
    if (asked?.closing === 'unreachable') keepRef.current?.focus()
  }, [asked?.closing])

  function ask(link: Link) {
    onStart()
    setAsked({ link, closing: 'asking', settled: false })
    setOpen(true)
  }

  async function confirm(link: Link) {
    setAsked({ link, closing: 'closing', settled: false })
    const outcome = await onConfirm(link)
    if (outcome === 'serverUnreachable') {
      setAsked({ link, closing: 'unreachable', settled: false })
      return
    }
    // Still « Clôture… » while the dialog fades out.
    setAsked({ link, closing: 'closing', settled: true })
    setOpen(false)
  }

  function exited() {
    if (asked?.settled) onSettled()
    setAsked(null)
  }

  return (
    <>
      <LinkButton variant="outlined" link={event._links.closeTheStand} onFollow={ask}>
        {CLOSE_THE_STAND}
      </LinkButton>
      {asked !== null && (
        <Dialog
          open={open}
          onClose={() => !closing && setOpen(false)}
          aria-labelledby={questionId}
          fullWidth
          maxWidth="xs"
          // The page behind is read again before the dialog closes: it is given back to assistive technologies at once,
          // not only once the dialog has faded out.
          closeAfterTransition={false}
          slotProps={{ transition: { onExited: exited } }}
        >
          {asked.closing === 'unreachable' && (
            <DialogContent sx={{ pb: 0 }}>
              <Banner tone="error">Impossible de joindre le serveur. Réessayez.</Banner>
            </DialogContent>
          )}
          <DialogTitle id={questionId}>Clôturer la buvette ?</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Plus aucune vente ne pourra être enregistrée et les bénévoles n'auront plus accès à la caisse. La clôture
              est définitive.
            </DialogContentText>
          </DialogContent>
          <DialogActions
            disableSpacing
            sx={{
              flexDirection: { xs: 'column', sm: 'row-reverse' },
              alignItems: { xs: 'stretch', sm: 'center' },
              justifyContent: { sm: 'flex-start' },
              gap: 1,
              px: 3,
              pb: 3,
            }}
          >
            <Button variant="contained" disabled={closing} onClick={() => void confirm(asked.link)}>
              {closing ? 'Clôture…' : CLOSE_THE_STAND}
            </Button>
            {/* On « Garder la buvette ouverte »: two taps in a row on « Clôturer la buvette » must not close the stand. */}
            <Button variant="text" autoFocus ref={keepRef} disabled={closing} onClick={() => setOpen(false)}>
              Garder la buvette ouverte
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  )
}
