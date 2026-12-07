import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { volunteerApi, type CashRegisterView } from '../api/volunteerApi'
import { CashRegister, type CashRegisterExit } from '../cashRegister/CashRegister'
import {
  CASH_REGISTER_NOT_FOUND,
  EnterTheCashRegister,
  SERVER_UNREACHABLE,
  type Notice,
} from '../cashRegister/EnterTheCashRegister'
import { forgetVolunteerToken, storeVolunteerToken, volunteerToken } from '../cashRegister/volunteerSession'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { codesOf } from '../menu/menuRefusals'
import { Banner } from '../ui/Banner'

const ENTRY_TITLE = 'Caisse bénévoles'
const ACCESS_EXPIRED = 'Votre accès a expiré, saisissez à nouveau le code.'

const EXIT_NOTICES: Record<CashRegisterExit, Notice> = {
  sessionExpired: { tone: 'info', text: ACCESS_EXPIRED },
  eventGone: { tone: 'error', text: CASH_REGISTER_NOT_FOUND },
}

function exitTo(eventId: string, reason: CashRegisterExit): Screen {
  forgetVolunteerToken(eventId)
  return { kind: 'entry', notice: EXIT_NOTICES[reason] }
}

type Screen =
  | { kind: 'entry'; notice?: Notice }
  | { kind: 'loading'; token: string }
  | { kind: 'entered'; view: CashRegisterView; token: string }
  | { kind: 'unreachable'; token: string }

export function VolunteerCashRegisterPage() {
  const { eventId = '' } = useParams()
  const [screen, setScreen] = useState<Screen>(() => {
    const token = volunteerToken(eventId)
    return token === undefined ? { kind: 'entry' } : { kind: 'loading', token }
  })

  useDocumentTitle(screen.kind === 'entered' ? screen.view.eventName : ENTRY_TITLE)

  useEffect(() => {
    if (screen.kind !== 'loading') return
    let active = true
    const { token } = screen
    volunteerApi
      .showTheCashRegister(eventId, token)
      .then((response) => {
        if (!active) return
        if (response.status === 200) {
          setScreen({ kind: 'entered', view: response.body as CashRegisterView, token })
        } else if (response.status === 401) {
          setScreen(exitTo(eventId, 'sessionExpired'))
        } else if (response.status === 404 && codesOf(response.body)?.includes('EVENT_NOT_FOUND')) {
          setScreen(exitTo(eventId, 'eventGone'))
        } else {
          setScreen({ kind: 'unreachable', token })
        }
      })
      .catch(() => active && setScreen({ kind: 'unreachable', token }))
    return () => {
      active = false
    }
  }, [eventId, screen])

  const exit = (reason: CashRegisterExit) => setScreen(exitTo(eventId, reason))

  function entered(token: string) {
    storeVolunteerToken(eventId, token)
    setScreen({ kind: 'loading', token })
  }

  return (
    <Stack spacing={3} sx={{ maxWidth: 480, mx: 'auto' }}>
      {screen.kind === 'entered' ? (
        <CashRegister view={screen.view} eventId={eventId} token={screen.token} onExit={exit} />
      ) : (
        <Typography variant="h1">{ENTRY_TITLE}</Typography>
      )}
      {screen.kind === 'entry' && (
        <EnterTheCashRegister eventId={eventId} notice={screen.notice} onEntered={entered} />
      )}
      {screen.kind === 'loading' && <Typography role="status">Chargement de la caisse…</Typography>}
      {screen.kind === 'unreachable' && (
        <>
          <Banner tone="error">{SERVER_UNREACHABLE}</Banner>
          <Button
            variant="tonal"
            onClick={() => setScreen({ kind: 'loading', token: screen.token })}
            sx={{ alignSelf: 'flex-start' }}
          >
            Réessayer
          </Button>
        </>
      )}
    </Stack>
  )
}
