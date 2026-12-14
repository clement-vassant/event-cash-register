import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import Button from '@mui/material/Button'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useId, useState } from 'react'
import type { Link } from '../api/links'
import type { EventView, StandSetupToCopyView } from '../api/organizerApi'
import { CopyAStandSetupDialog } from './CopyAStandSetupDialog'

const STAND_SETUP_TITLE = "Reprendre la carte et les réglages d'un événement"

// `chooseAgain`: the copy was refused, but other events can still be copied; the dialog goes back to their list.
export type StandSetupCopyOutcome = 'settled' | 'serverUnreachable' | { kind: 'chooseAgain'; message: string }

type Props = {
  event: EventView
  onStart: () => void
  onConfirm: (entry: StandSetupToCopyView, link: Link) => Promise<StandSetupCopyOutcome>
  // Called once the dialog has let go of the focus, after the event was read again.
  onSettled: () => void
}

export function CopyAStandSetup({ event, onStart, onConfirm, onSettled }: Props) {
  const titleId = useId()
  const [shown, setShown] = useState(false)
  const [open, setOpen] = useState(false)
  const [settled, setSettled] = useState(false)
  const offered = event.standSetupsToCopy.filter((entry) => entry._links.copyAStandSetup !== undefined)

  function choose() {
    onStart()
    setSettled(false)
    setShown(true)
    setOpen(true)
  }

  function close(once: 'settled' | 'cancelled') {
    setSettled(once === 'settled')
    setOpen(false)
  }

  function exited() {
    if (settled) onSettled()
    setShown(false)
  }

  return (
    <>
      {offered.length > 0 && (
        <Paper component="section" variant="outlined" aria-labelledby={titleId} sx={{ p: 2 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{ alignItems: { xs: 'stretch', sm: 'center' } }}
          >
            <Stack direction="row" spacing={2} sx={{ flex: 1, alignItems: 'flex-start' }}>
              <ContentCopyOutlined aria-hidden color="primary" sx={{ mt: 0.5 }} />
              <Stack spacing={0.5}>
                <Typography id={titleId} variant="h2">
                  {STAND_SETUP_TITLE}
                </Typography>
                <Typography color="text.secondary">
                  Carte, consigne gobelet et paiement par carte bancaire d'un autre événement de l'association. Tout
                  reste modifiable ensuite.
                </Typography>
              </Stack>
            </Stack>
            <Button variant="tonal" onClick={choose} sx={{ flexShrink: 0 }}>
              Choisir un événement
            </Button>
          </Stack>
        </Paper>
      )}
      {shown && (
        <CopyAStandSetupDialog
          open={open}
          event={event}
          offered={offered}
          onConfirm={onConfirm}
          onClose={close}
          onExited={exited}
        />
      )}
    </>
  )
}
