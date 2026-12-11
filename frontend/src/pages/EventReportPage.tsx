import RefreshOutlined from '@mui/icons-material/RefreshOutlined'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import type { ApiResponse } from '../api/http'
import { followLink, type Link as ApiLink } from '../api/links'
import { organizerApi, type EventReportView, type EventView, type SalesView } from '../api/organizerApi'
import { MY_EVENTS_PATH } from '../auth/session'
import { formatDateTime, formatTime } from '../format/dates'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { codesOf } from '../menu/menuRefusals'
import type { CancellationAnswer } from '../report/CancelASaleAfterwards'
import { EventReport } from '../report/EventReport'
import type { CancellationNotice } from '../report/ListedSale'
import { SalesSection } from '../report/SalesSection'
import { Banner } from '../ui/Banner'
import { EventStatusChip } from '../ui/EventStatusChip'
import type { EventPageState } from './EventPage'

const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

// 'unread' when the server could not give the sales, 'absent' when the event offers no link to them.
type Sales = SalesView['sales'] | 'unread' | 'absent'

type Figures = { event: EventView; report: EventReportView; sales: Sales; computedAt: Date }

type Unread = { kind: 'noReport' } | { kind: 'notFound' } | { kind: 'failed' }

// On 401, the API layer has already sent the organizer to the login page: the page has nothing more to show.
type Outcome = { kind: 'read'; figures: Figures } | Unread | { kind: 'sessionExpired' }

type SalesOutcome =
  | { kind: 'read'; sales: SalesView['sales'] }
  | { kind: 'unread' }
  | { kind: 'noReport' }
  | { kind: 'notFound' }
  | { kind: 'sessionExpired' }

type Shown = { kind: 'shown'; figures: Figures; refreshing: boolean; refreshFailed: boolean; readingSales: boolean }

type Loaded = { kind: 'loading' } | Shown | Unread

function failureOf(response: ApiResponse): Outcome {
  if (response.status === 401) return { kind: 'sessionExpired' }
  if (response.status === 404) return { kind: 'notFound' }
  return { kind: 'failed' }
}

function notOpen(response: ApiResponse): boolean {
  return response.status === 409 && (codesOf(response.body)?.includes('EVENT_NOT_OPEN') ?? false)
}

// The event first, for its name, its status and its cash float; then its report and its sales together, through the
// event's own links. Without its report the page shows nothing; without its sales, it still shows the report.
async function readTheReport(readTheEvent: () => Promise<ApiResponse>): Promise<Outcome> {
  try {
    const eventResponse = await readTheEvent()
    if (eventResponse.status !== 200) return failureOf(eventResponse)
    const event = eventResponse.body as EventView
    const link = event._links.showTheEventReport
    if (link === undefined) return { kind: 'noReport' }
    const salesLink = event._links.listTheSales
    const [reportResponse, salesOutcome] = await Promise.all([
      followLink(link),
      salesLink === undefined ? undefined : readTheSales(salesLink),
    ])
    if (salesOutcome?.kind === 'sessionExpired') return salesOutcome
    if (reportResponse.status !== 200) return notOpen(reportResponse) ? { kind: 'noReport' } : failureOf(reportResponse)
    if (salesOutcome?.kind === 'noReport' || salesOutcome?.kind === 'notFound') return salesOutcome
    const report = reportResponse.body as EventReportView
    const sales = salesOutcome === undefined ? 'absent' : salesOutcome.kind === 'read' ? salesOutcome.sales : 'unread'
    return { kind: 'read', figures: { event, report, sales, computedAt: new Date() } }
  } catch {
    return { kind: 'failed' }
  }
}

async function readTheSales(link: ApiLink): Promise<SalesOutcome> {
  try {
    const response = await followLink(link)
    if (response.status === 200) return { kind: 'read', sales: (response.body as SalesView).sales }
    if (response.status === 401) return { kind: 'sessionExpired' }
    if (response.status === 404) return { kind: 'notFound' }
    if (notOpen(response)) return { kind: 'noReport' }
    return { kind: 'unread' }
  } catch {
    return { kind: 'unread' }
  }
}

export function EventReportPage() {
  const { eventId = '' } = useParams()
  // Opened from the event page, the page follows the event's own link; opened from its address, it only knows the id.
  const self = (useLocation().state as EventPageState | null)?.self
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [cancellationNotice, setCancellationNotice] = useState<CancellationNotice | undefined>(undefined)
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
    // All or nothing: the report and the sales on screen always speak of the same moment.
    const salesUnread = outcome.kind === 'read' && outcome.figures.sales === 'unread'
    if (outcome.kind === 'failed' || salesUnread) {
      setLoaded({ ...shown, refreshing: false, refreshFailed: true })
      return
    }
    switch (outcome.kind) {
      case 'read':
        setLoaded(shownWith(outcome.figures))
        break
      case 'sessionExpired':
        break
      default:
        setLoaded(outcome)
    }
  }

  // Only the sales are read again: the report on screen stays as it is.
  async function retrySales(link: ApiLink) {
    setLoaded((current) => (current.kind === 'shown' ? { ...current, readingSales: true } : current))
    const outcome = await readTheSales(link)
    switch (outcome.kind) {
      case 'read':
      case 'unread': {
        const sales = outcome.kind === 'read' ? outcome.sales : 'unread'
        setLoaded((current) =>
          current.kind === 'shown' ? { ...current, figures: { ...current.figures, sales }, readingSales: false } : current,
        )
        break
      }
      case 'sessionExpired':
        break
      default:
        setLoaded(outcome)
    }
  }

  // Like « Actualiser »: the sale read again shows it cancelled, and the report above no longer counts it.
  function cancellationAnswered(shown: Shown, saleId: string, answer: CancellationAnswer) {
    setCancellationNotice({ saleId, answer })
    if (answer !== 'notFound') void refresh(shown)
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
      const { event, report, sales, computedAt } = loaded.figures
      const salesLink = event._links.listTheSales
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
          <EventReport report={report} cashFloatCents={event.cashFloatCents}>
            {sales !== 'absent' && salesLink !== undefined && (
              <SalesSection
                sales={sales}
                reading={loaded.readingSales}
                onRetry={() => void retrySales(salesLink)}
                cancelling={{
                  notice: cancellationNotice,
                  onAnswered: (saleId, answer) => cancellationAnswered(loaded, saleId, answer),
                  onShowTheReport: () => titleRef.current?.focus(),
                }}
              />
            )}
          </EventReport>
        </Stack>
      )
    }
  }
}

function shownWith(figures: Figures): Shown {
  return { kind: 'shown', figures, refreshing: false, refreshFailed: false, readingSales: false }
}

function titleOf(report: EventReportView): string {
  return report.provisional ? 'Bilan provisoire' : 'Bilan'
}
