import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import { followLink, type Link } from '../api/links'
import type { EventView, PaymentTerminalBody } from '../api/organizerApi'
import type { ReloadOutcome } from '../menu/MenuSection'
import { Banner } from '../ui/Banner'
import { visuallyHidden } from '../ui/visuallyHidden'
import { paymentTerminalRefusalOf } from './paymentTerminalRefusals'
import { SETTINGS_FROZEN } from './settingsFrozen'

type PaymentTerminalValue = EventView['paymentTerminal']

const SAVED = 'Paiement par carte bancaire enregistré.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const RELOAD_FAILED = "Impossible de recharger l'événement. Rechargez la page."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const LINE = '[data-focus="payment-terminal-line"]'
const SWITCH = 'input[role="switch"]'

const SHOWN: Record<PaymentTerminalValue, string> = { AVAILABLE: 'accepté', NONE: 'non accepté' }

type Props = {
  event: EventView
  reload: (self: Link) => Promise<ReloadOutcome>
}

export function PaymentTerminal({ event, reload }: Props) {
  const [announcement, setAnnouncement] = useState('')
  const [alert, setAlert] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [focusTarget, setFocusTarget] = useState<{ selector: string } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const link = event._links.setThePaymentTerminal

  // The switch is disabled while its change is sent, which drops the focus: it is given back once settled.
  useEffect(() => {
    if (focusTarget !== null) rootRef.current?.querySelector<HTMLElement>(focusTarget.selector)?.focus()
  }, [focusTarget])

  async function reloadSafely(): Promise<ReloadOutcome> {
    try {
      return await reload(event._links.self)
    } catch {
      return { kind: 'failed' }
    }
  }

  // Tells where the focus goes once the change is settled.
  async function save(link: Link, paymentTerminal: PaymentTerminalValue): Promise<string> {
    const body: PaymentTerminalBody = { paymentTerminal }
    let response
    try {
      response = await followLink(link, body)
    } catch {
      setAlert(SERVER_UNREACHABLE)
      return SWITCH
    }
    if (response.status >= 200 && response.status < 300) {
      const reloaded = await reloadSafely()
      if (reloaded.kind === 'failed') setAlert(RELOAD_FAILED)
      if (reloaded.kind === 'reloaded') setAnnouncement(SAVED)
      return SWITCH
    }
    const refusal = paymentTerminalRefusalOf(response)
    switch (refusal.kind) {
      case 'serverUnreachable':
        setAlert(SERVER_UNREACHABLE)
        return SWITCH
      case 'sessionExpired':
        // The API layer has already sent the organizer to the login page.
        return SWITCH
      case 'changedMeanwhile':
        setAlert(EVENT_CHANGED_MEANWHILE)
        await reloadSafely()
        return SWITCH
      case 'notInPreparation':
        setAlert(SETTINGS_FROZEN)
        await reloadSafely()
        // The switch is gone with its link: the line takes the focus.
        return LINE
      case 'eventGone':
        await reloadSafely()
        return SWITCH
    }
  }

  async function toggle(link: Link, accepted: boolean) {
    setAnnouncement('')
    setAlert(null)
    setPending(true)
    const selector = await save(link, accepted ? 'AVAILABLE' : 'NONE')
    setPending(false)
    setFocusTarget({ selector })
  }

  return (
    <Stack ref={rootRef} spacing={2}>
      {alert !== null && <Banner tone="error">{alert}</Banner>}
      {/* Always rendered, so that screen readers already watch the live region when an announcement arrives. */}
      <Box sx={announcement === '' ? visuallyHidden : undefined}>
        <Banner tone="success">{announcement}</Banner>
      </Box>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} useFlexGap sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          {/* One text node, so that the line reads as a single sentence. */}
          <Typography tabIndex={-1} data-focus="payment-terminal-line">
            {`Paiement par carte bancaire : ${SHOWN[event.paymentTerminal]}`}
          </Typography>
          {link !== undefined && (
            <Switch
              checked={event.paymentTerminal === 'AVAILABLE'}
              disabled={pending}
              onChange={(change) => toggle(link, change.target.checked)}
              slotProps={{
                input: {
                  role: 'switch',
                  'aria-label': 'Accepter le paiement par carte bancaire',
                },
              }}
            />
          )}
        </Stack>
      </Paper>
    </Stack>
  )
}
