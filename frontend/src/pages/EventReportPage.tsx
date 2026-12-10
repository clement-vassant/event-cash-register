import RefreshOutlined from '@mui/icons-material/RefreshOutlined'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import type { ApiResponse } from '../api/http'
import { followLink } from '../api/links'
import { organizerApi, type EventReportView, type EventView } from '../api/organizerApi'
import { MY_EVENTS_PATH } from '../auth/session'
import { formatDateTime, formatTime } from '../format/dates'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { codesOf } from '../menu/menuRefusals'
import { EventReport } from '../report/EventReport'
import { Banner } from '../ui/Banner'
import { EventStatusChip } from '../ui/EventStatusChip'
import type { EventPageState } from './EventPage'

const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

type Figures = { event: EventView; report: EventReportView; computedAt: Date }

type Unread = { kind: 'noReport' } | { kind: 'notFound' } | { kind: 'failed' }

// On 401, the API layer has already sent the organizer to the login page: the page has nothing more to show.
type Outcome = { kind: 'read'; figures: Figures } | Unread | { kind: 'sessionExpired' }

type Shown = { kind: 'shown'; figures: Figures; refreshing: boolean; refreshFailed: boolean }

type Loaded = { kind: 'loading' } | Shown | Unread

function failureOf(response: ApiResponse): Outcome {
  if (response.status === 401) return { kind: 'sessionExpired' }
  if (response.status === 404) return { kind: 'notFound' }
  return { kind: 'failed' }
}

// The event first, for its name, its status and its cash float; then the report, through the event's own link.
async function readTheReport(readTheEvent: () => Promise<ApiResponse>): Promise<Outcome> {
  try {
    const eventResponse = await readTheEvent()
    if (eventResponse.status !== 200) return failureOf(eventResponse)
    const event = eventResponse.body as EventView
    const link = event._links.showTheEventReport
    if (link === undefined) return { kind: 'noReport' }
    const reportResponse = await followLink(link)
    if (reportResponse.status === 200) {
      const figures = { event, report: reportResponse.body as EventReportView, computedAt: new Date() }
      return { kind: 'read', figures }
    }
    if (reportResponse.status === 409 && codesOf(reportResponse.body)?.includes('EVENT_NOT_OPEN')) {
      return { kind: 'noReport' }
    }
    return failureOf(reportResponse)
  } catch {
    return { kind: 'failed' }
  }
}

export function EventReportPage() {
  const { eventId = '' } = useParams()
  // Opened from the event page, the page follows the event's own link; opened from its address, it only knows the id.
  const self = (useLocation().state as EventPageState | null)?.self
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useDocumentTitle(
    loaded.kind === 'shown'
      ? `${titleOf(loaded.figures.report)} – ${loaded.figures.event.name}`
      : loaded.kind === 'notFound'
        ? 'Événement introuvable'
        : null,
  )

  useEffect(() => {
    let active = true
    readTheReport(() => (self !== undefined ? followLink(self) : organizerApi.showAnEvent(eventId))).then(
      (outcome) => {
        if (!active || outcome.kind === 'sessionExpired') return
        setLoaded(outcome.kind === 'read' ? shownWith(outcome.figures) : outcome)
      },
    )
    return () => {
      active = false
    }
  }, [eventId, self, attempt])

  useEffect(() => {
    if (loaded.kind === 'shown') titleRef.current?.focus()
  }, [loaded.kind])

  function retry() {
    setLoaded({ kind: 'loading' })
    setAttempt((count) => count + 1)
  }

  // The last figures stay on screen while they are read again, and when reading them again fails.
  async function refresh(shown: Shown) {
    setLoaded({ ...shown, refreshing: true, refreshFailed: false })
    const outcome = await readTheReport(() => followLink(shown.figures.event._links.self))
    switch (outcome.kind) {
      case 'read':
        setLoaded(shownWith(outcome.figures))
        break
      case 'failed':
        setLoaded({ ...shown, refreshing: false, refreshFailed: true })
        break
      case 'sessionExpired':
        break
      default:
        setLoaded(outcome)
    }
  }

  switch (loaded.kind) {
    case 'loading':
      return <Typography role="status">Chargement du bilan…</Typography>
    case 'failed':
      return (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Banner tone="error">{SERVER_UNREACHABLE}</Banner>
          <Button variant="tonal" onClick={retry}>
            Réessayer
          </Button>
        </Stack>
      )
    case 'notFound':
      return (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography variant="h1">Événement introuvable</Typography>
          <Typography>Cet événement n'existe pas ou plus. Vérifiez le lien.</Typography>
          <Link component={RouterLink} to={MY_EVENTS_PATH}>
            Retour à mes événements
          </Link>
        </Stack>
      )
    case 'noReport':
      return (
        <Stack spacing={2}>
          <Typography variant="h1">Bilan</Typography>
          <Typography>Le bilan sera disponible une fois la buvette ouverte.</Typography>
        </Stack>
      )
    case 'shown': {
      const { event, report, computedAt } = loaded.figures
      return (
        <Stack spacing={3}>
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography variant="h1" ref={titleRef} tabIndex={-1}>
              {titleOf(report)}
            </Typography>
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <Typography variant="h3" component="p">
                {event.name}
              </Typography>
              <EventStatusChip status={event.status} />
              {event.closedAt !== undefined && <Typography>Clôturée le {formatDateTime(event.closedAt)}</Typography>}
            </Stack>
            {report.provisional && (
              <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                <Button
                  variant="tonal"
                  startIcon={<RefreshOutlined aria-hidden />}
                  disabled={loaded.refreshing}
                  onClick={() => void refresh(loaded)}
                >
                  {loaded.refreshing ? 'Actualisation…' : 'Actualiser'}
                </Button>
                <Typography role="status" color="text.secondary">
                  Calculé à {formatTime(computedAt)}
                </Typography>
              </Stack>
            )}
          </Stack>
          {loaded.refreshFailed && <Banner tone="error">{SERVER_UNREACHABLE}</Banner>}
          <EventReport report={report} cashFloatCents={event.cashFloatCents} />
        </Stack>
      )
    }
  }
}

function shownWith(figures: Figures): Shown {
  return { kind: 'shown', figures, refreshing: false, refreshFailed: false }
}

function titleOf(report: EventReportView): string {
  return report.provisional ? 'Bilan provisoire' : 'Bilan'
}
