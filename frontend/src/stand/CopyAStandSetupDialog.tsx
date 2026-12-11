import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useId, useRef, useState } from 'react'
import type { Link } from '../api/links'
import type { EventView, StandSetupToCopyView } from '../api/organizerApi'
import { formatIsoDate } from '../format/dates'
import { formatCents } from '../format/euros'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'
import { visuallyHidden } from '../ui/visuallyHidden'
import type { StandSetupCopyOutcome } from './CopyAStandSetup'

const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

type Settings = Pick<EventView, 'lendsCups' | 'cupDepositCents' | 'paymentTerminal'>

const cupDepositOf = ({ lendsCups, cupDepositCents }: Settings) => (lendsCups ? formatCents(cupDepositCents) : 'aucune')
const paymentTerminalOf = ({ paymentTerminal }: Settings) =>
  paymentTerminal === 'AVAILABLE' ? 'accepté' : 'non accepté'
const itemCountOf = ({ menuItemCount }: StandSetupToCopyView) =>
  `${menuItemCount} ${menuItemCount > 1 ? 'articles' : 'article'}`

// Compares two labels already formatted from the API, so that the organizer sees at a glance what stays.
const changeOf = (copied: string, current: string) =>
  copied === current ? `${copied}, comme maintenant` : `${copied} au lieu de : ${current}`

type Step = { kind: 'list' } | { kind: 'recap'; entry: StandSetupToCopyView; link: Link }

type Props = {
  open: boolean
  event: EventView
  offered: StandSetupToCopyView[]
  onConfirm: (entry: StandSetupToCopyView, link: Link) => Promise<StandSetupCopyOutcome>
  onClose: (once: 'settled' | 'cancelled') => void
  onExited: () => void
}

export function CopyAStandSetupDialog({ open, event, offered, onConfirm, onClose, onExited }: Props) {
  const titleId = useId()
  const listId = useId()
  const [step, setStep] = useState<Step>({ kind: 'list' })
  const [copying, setCopying] = useState(false)
  const [alert, setAlert] = useState<string | null>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  // On each step, and after a failure that dropped the focus from the inactive buttons, the focus goes on the title:
  // no button is chosen in advance.
  useEffect(() => {
    titleRef.current?.focus()
  }, [step, alert])

  function review(entry: StandSetupToCopyView, link: Link) {
    setAlert(null)
    setStep({ kind: 'recap', entry, link })
  }

  function backToTheList() {
    setAlert(null)
    setStep({ kind: 'list' })
  }

  async function copy(entry: StandSetupToCopyView, link: Link) {
    setCopying(true)
    setAlert(null)
    const outcome = await onConfirm(entry, link)
    if (outcome === 'serverUnreachable') {
      setCopying(false)
      setAlert(SERVER_UNREACHABLE)
      return
    }
    if (outcome !== 'settled') {
      setCopying(false)
      setAlert(outcome.message)
      setStep({ kind: 'list' })
      return
    }
    // Still « Reprise… » while the dialog fades out.
    onClose('settled')
  }

  return (
    <Dialog
      open={open}
      onClose={() => !copying && onClose('cancelled')}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      // The page behind is read again before the dialog closes: it is given back to assistive technologies at once,
      // not only once the dialog has faded out.
      closeAfterTransition={false}
      slotProps={{ transition: { onExited } }}
    >
      {alert !== null && (
        <DialogContent sx={{ pb: 0 }}>
          <Banner tone="error">{alert}</Banner>
        </DialogContent>
      )}
      {step.kind === 'list' ? (
        <>
          <DialogTitle id={titleId} ref={titleRef} tabIndex={-1}>
            Reprendre la carte et les réglages
          </DialogTitle>
          <DialogContent>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              De quel événement de l'association ?
            </Typography>
            <Stack
              component="ul"
              aria-label="Événements à reprendre"
              spacing={1}
              sx={{ m: 0, p: 0, listStyle: 'none' }}
            >
              {offered.map((entry) => (
                <li key={entry.eventId}>
                  <StandSetupEntry entry={entry} listId={listId} onChoose={review} />
                </li>
              ))}
            </Stack>
          </DialogContent>
        </>
      ) : (
        <>
          <DialogTitle id={titleId} ref={titleRef} tabIndex={-1}>
            Reprendre « {step.entry.name} » ?
          </DialogTitle>
          <DialogContent>
            <Typography sx={{ mb: 2 }}>« {event.name} » prendra :</Typography>
            <Box
              component="dl"
              sx={{
                m: 0,
                display: 'grid',
                gridTemplateColumns: 'max-content 1fr',
                columnGap: 3,
                rowGap: 1.5,
              }}
            >
              <Typography component="dt" color="text.secondary">
                Carte
              </Typography>
              <Typography component="dd" sx={{ m: 0 }}>
                {itemCountOf(step.entry)}
              </Typography>
              <Typography component="dt" color="text.secondary">
                Consigne gobelet
              </Typography>
              <Typography component="dd" sx={{ m: 0 }}>
                {changeOf(cupDepositOf(step.entry), cupDepositOf(event))}
              </Typography>
              <Typography component="dt" color="text.secondary">
                Paiement par carte bancaire
              </Typography>
              <Typography component="dd" sx={{ m: 0 }}>
                {changeOf(paymentTerminalOf(step.entry), paymentTerminalOf(event))}
              </Typography>
            </Box>
            <Typography color="text.secondary" sx={{ mt: 2 }}>
              Le nom, la date, le fond de caisse et le code d'accès ne changent pas. Tout reste modifiable jusqu'à
              l'ouverture.
            </Typography>
          </DialogContent>
        </>
      )}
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
        {step.kind === 'recap' && (
          <>
            <LinkButton
              variant="contained"
              link={step.link}
              disabled={copying}
              onFollow={(link) => void copy(step.entry, link)}
            >
              {copying ? 'Reprise…' : 'Reprendre'}
            </LinkButton>
            <Button variant="text" disabled={copying} onClick={backToTheList}>
              Choisir un autre événement
            </Button>
          </>
        )}
        <Button variant="text" disabled={copying} onClick={() => onClose('cancelled')}>
          Annuler
        </Button>
      </DialogActions>
    </Dialog>
  )
}

type EntryProps = {
  entry: StandSetupToCopyView
  listId: string
  onChoose: (entry: StandSetupToCopyView, link: Link) => void
}

function StandSetupEntry({ entry, listId, onChoose }: EntryProps) {
  const descriptionId = `${listId}-${entry.eventId}`
  const date = formatIsoDate(entry.date)
  const contents = `${itemCountOf(entry)} · consigne gobelet : ${cupDepositOf(entry)}`
  const card = `carte bancaire ${paymentTerminalOf(entry) === 'accepté' ? 'acceptée' : 'non acceptée'}`
  return (
    <>
      <LinkButton
        variant="outlined"
        link={entry._links.copyAStandSetup}
        onFollow={(link) => onChoose(entry, link)}
        aria-describedby={descriptionId}
        fullWidth
        sx={{
          justifyContent: 'flex-start',
          textAlign: 'left',
          textTransform: 'none',
          py: 1.5,
        }}
      >
        <Stack sx={{ alignItems: 'flex-start' }}>
          <Typography component="span" sx={{ fontWeight: 500 }}>
            {entry.name}
          </Typography>
          <Box
            component="span"
            aria-hidden
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'flex-start',
            }}
          >
            <Typography component="span" variant="body2" color="text.secondary">
              {date}
            </Typography>
            <Typography component="span" variant="body2" color="text.secondary">
              {contents}
            </Typography>
            <Typography component="span" variant="body2" color="text.secondary">
              {card}
            </Typography>
          </Box>
        </Stack>
      </LinkButton>
      {/* Outside the button, so that its name stays the name of the event. */}
      <Box component="span" id={descriptionId} sx={visuallyHidden}>
        {`${date}, ${contents}, ${card}`}
      </Box>
    </>
  )
}
