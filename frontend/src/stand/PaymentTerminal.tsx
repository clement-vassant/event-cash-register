import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Paper from '@mui/material/Paper'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { followLink, type Link } from '../api/links'
import type { EventView, PaymentTerminalBody } from '../api/organizerApi'
import type { ReloadOutcome } from '../menu/MenuSection'
import { Banner } from '../ui/Banner'
import { LinkButton } from '../ui/LinkButton'
import { visuallyHidden } from '../ui/visuallyHidden'
import { paymentTerminalRefusalOf } from './paymentTerminalRefusals'

type PaymentTerminalValue = EventView['paymentTerminal']

export const SETTINGS_FROZEN =
  'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'
const SAVED = 'Paiement par carte bancaire enregistré.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const RELOAD_FAILED = "Impossible de recharger l'événement. Rechargez la page."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const LINE = '[data-focus="payment-terminal-line"]'
const EDIT = '[data-focus="edit-payment-terminal"]'

const SHOWN: Record<PaymentTerminalValue, string> = { AVAILABLE: 'accepté', NONE: 'non accepté' }

type Props = {
  event: EventView
  reload: (self: Link) => Promise<ReloadOutcome>
}

export function PaymentTerminal({ event, reload }: Props) {
  // The open form keeps the link it was opened with, the one its submission follows.
  const [openWith, setOpenWith] = useState<Link | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [alert, setAlert] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<{ selector: string } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (focusTarget !== null) rootRef.current?.querySelector<HTMLElement>(focusTarget.selector)?.focus()
  }, [focusTarget])

  function open(link: Link) {
    setAnnouncement('')
    setAlert(null)
    setOpenWith(link)
  }

  function close(selector: string) {
    setOpenWith(null)
    setFocusTarget({ selector })
  }

  async function reloadSafely(): Promise<ReloadOutcome> {
    try {
      return await reload(event._links.self)
    } catch {
      return { kind: 'failed' }
    }
  }

  // Tells the form whether it stays open on an unreachable server.
  async function save(link: Link, paymentTerminal: PaymentTerminalValue): Promise<'settled' | 'serverUnreachable'> {
    const body: PaymentTerminalBody = { paymentTerminal }
    let response
    try {
      response = await followLink(link, body)
    } catch {
      return 'serverUnreachable'
    }
    if (response.status >= 200 && response.status < 300) {
      const reloaded = await reloadSafely()
      if (reloaded.kind === 'failed') setAlert(RELOAD_FAILED)
      if (reloaded.kind === 'reloaded') setAnnouncement(SAVED)
      close(EDIT)
      return 'settled'
    }
    const refusal = paymentTerminalRefusalOf(response)
    switch (refusal.kind) {
      case 'serverUnreachable':
        return 'serverUnreachable'
      case 'sessionExpired':
        // The API layer has already sent the organizer to the login page.
        return 'settled'
      case 'changedMeanwhile':
        setAlert(EVENT_CHANGED_MEANWHILE)
        await reloadSafely()
        close(EDIT)
        return 'settled'
      case 'notInPreparation':
        setAlert(SETTINGS_FROZEN)
        await reloadSafely()
        // "Modifier" is gone with its link: the line takes the focus.
        close(LINE)
        return 'settled'
      case 'eventGone':
        await reloadSafely()
        return 'settled'
    }
  }

  return (
    <Stack ref={rootRef} spacing={2}>
      {alert !== null && <Banner tone="error">{alert}</Banner>}
      {/* Always rendered, so that screen readers already watch the live region when an announcement arrives. */}
      <Box sx={announcement === '' ? visuallyHidden : undefined}>
        <Banner tone="success">{announcement}</Banner>
      </Box>
      <Paper variant="outlined" sx={{ p: 2 }}>
        {openWith !== null ? (
          <PaymentTerminalForm
            paymentTerminal={event.paymentTerminal}
            onSubmit={(paymentTerminal) => save(openWith, paymentTerminal)}
            onCancel={() => close(EDIT)}
          />
        ) : (
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            useFlexGap
            sx={{ justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, flexWrap: 'wrap' }}
          >
            {/* One text node, so that the line reads as a single sentence. */}
            <Typography tabIndex={-1} data-focus="payment-terminal-line">
              {`Paiement par carte bancaire : ${SHOWN[event.paymentTerminal]}`}
            </Typography>
            <LinkButton
              variant="outlined"
              data-focus="edit-payment-terminal"
              link={event._links.setThePaymentTerminal}
              onFollow={open}
            >
              Modifier
              <Box component="span" sx={visuallyHidden}>
                {' '}
                le paiement par carte bancaire
              </Box>
            </LinkButton>
          </Stack>
        )}
      </Paper>
    </Stack>
  )
}

type FormProps = {
  paymentTerminal: PaymentTerminalValue
  onSubmit: (paymentTerminal: PaymentTerminalValue) => Promise<'settled' | 'serverUnreachable'>
  onCancel: () => void
}

function PaymentTerminalForm({ paymentTerminal, onSubmit, onCancel }: FormProps) {
  const [choice, setChoice] = useState(paymentTerminal)
  const [serverError, setServerError] = useState(false)
  const [pending, setPending] = useState(false)
  const checked = useRef<HTMLInputElement>(null)

  useEffect(() => {
    checked.current?.focus()
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setServerError(false)
    setPending(true)
    const outcome = await onSubmit(choice)
    setPending(false)
    if (outcome === 'serverUnreachable') setServerError(true)
  }

  return (
    <Stack component="form" aria-label="Modifier le paiement par carte bancaire" spacing={2} onSubmit={submit} noValidate>
      {serverError && <Banner tone="error">{SERVER_UNREACHABLE}</Banner>}
      <FormControl>
        <FormLabel id="payment-terminal-label">Paiement par carte bancaire</FormLabel>
        <RadioGroup
          row
          aria-labelledby="payment-terminal-label"
          value={choice}
          onChange={(event) => setChoice(event.target.value as PaymentTerminalValue)}
        >
          <FormControlLabel
            value="AVAILABLE"
            label="Accepté"
            control={<Radio slotProps={{ input: { ref: choice === 'AVAILABLE' ? checked : undefined } }} />}
          />
          <FormControlLabel
            value="NONE"
            label="Non accepté"
            control={<Radio slotProps={{ input: { ref: choice === 'NONE' ? checked : undefined } }} />}
          />
        </RadioGroup>
      </FormControl>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button type="submit" variant="contained" disabled={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
        <Button variant="outlined" onClick={onCancel}>
          Annuler
        </Button>
      </Stack>
    </Stack>
  )
}
