import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import { followLink, type Link as ApiLink } from '../api/links'
import { organizerApi, type EventView, type StandSetupToCopyView } from '../api/organizerApi'
import { MY_EVENTS_PATH } from '../auth/session'
import { formatDateTime, formatIsoDate } from '../format/dates'
import { formatCents } from '../format/euros'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { MenuSection, type ReloadOutcome } from '../menu/MenuSection'
import { CloseTheStand, type StandClosingOutcome } from '../stand/CloseTheStand'
import { CopyAStandSetup, type StandSetupCopyOutcome } from '../stand/CopyAStandSetup'
import { PaymentTerminal } from '../stand/PaymentTerminal'
import { OpenTheStand, ADD_AN_ITEM_FIRST, type StandOpeningOutcome } from '../stand/OpenTheStand'
import { ShareCashRegister } from '../stand/ShareCashRegister'
import { SETTINGS_FROZEN } from '../stand/settingsFrozen'
import { standClosingRefusalOf } from '../stand/standClosingRefusals'
import { standOpeningRefusalOf } from '../stand/standOpeningRefusals'
import { standSetupCopyRefusalOf } from '../stand/standSetupCopyRefusals'
import { Banner } from '../ui/Banner'
import { EventStatusChip } from '../ui/EventStatusChip'

export type EventPageState = { self?: ApiLink }

const eventReportPath = (eventId: string) => `${MY_EVENTS_PATH}/${encodeURIComponent(eventId)}/report`

type Loaded = { kind: 'loading' } | { kind: 'found'; event: EventView } | { kind: 'notFound' } | { kind: 'failed' }

type PageBanner = { tone: 'success' | 'error'; text: string } | null

const STAND_OPEN = 'La buvette est ouverte.'
const NOT_IN_PREPARATION = "La buvette est déjà ouverte : la page montre son état actuel."
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const STAND_CLOSED = 'La buvette est clôturée.'
const ALREADY_CLOSED = 'La buvette est déjà clôturée : la page montre son état actuel.'
const MENU_NOT_EMPTY = "La carte n'est plus vide : un article y a été ajouté entre-temps."
const RELOAD_FAILED = "Impossible de recharger l'événement. Rechargez la page."
const standSetupCopied = (name: string) => `Carte et réglages de « ${name} » repris.`
const nothingLeftToCopy = (name: string) => `« ${name} » n'a plus d'article à reprendre.`
const copiedFromNotFound = (name: string) => `« ${name} » est introuvable.`
const CHOOSE_ANOTHER_EVENT = 'Choisissez un autre événement.'

export function EventPage() {
  const { eventId = '' } = useParams()
  // Opened from "Mes événements", the page follows the event's own link; opened from its address, it only knows the id.
  const self = (useLocation().state as EventPageState | null)?.self
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
  const [pageBanner, setPageBanner] = useState<PageBanner>(null)
  const [focusShare, setFocusShare] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useDocumentTitle(
    loaded.kind === 'found' ? loaded.event.name : loaded.kind === 'notFound' ? 'Événement introuvable' : null,
  )

  useEffect(() => {
    let active = true
    const read = self !== undefined ? followLink(self) : organizerApi.showAnEvent(eventId)
    read
      .then((response) => {
        if (!active) return
        if (response.status === 200) setLoaded({ kind: 'found', event: response.body as EventView })
        else if (response.status === 404) setLoaded({ kind: 'notFound' })
        // On 401, the API layer has already sent the organizer to the login page.
        else if (response.status !== 401) setLoaded({ kind: 'failed' })
      })
      .catch(() => active && setLoaded({ kind: 'failed' }))
    return () => {
      active = false
    }
  }, [eventId, self])

  // Read again after a menu change, without going back through the loading state nor moving the focus.
  const reload = useCallback(async (self: ApiLink): Promise<ReloadOutcome> => {
    const response = await followLink(self)
    if (response.status === 200) {
      const event = response.body as EventView
      setLoaded({ kind: 'found', event })
      return { kind: 'reloaded', event }
    }
    if (response.status === 404) {
      setLoaded({ kind: 'notFound' })
      return { kind: 'handled' }
    }
    // On 401, the API layer has already sent the organizer to the login page.
    if (response.status === 401) return { kind: 'handled' }
    return { kind: 'failed' }
  }, [])

  useEffect(() => {
    if (loaded.kind === 'found') titleRef.current?.focus()
  }, [loaded.kind])

  async function openTheStand(link: ApiLink, self: ApiLink): Promise<StandOpeningOutcome> {
    let response
    try {
      response = await followLink(link)
    } catch {
      return 'serverUnreachable'
    }
    if (response.status >= 200 && response.status < 300) {
      setPageBanner({ tone: 'success', text: STAND_OPEN })
      setFocusShare(true)
    } else {
      const refusal = standOpeningRefusalOf(response)
      switch (refusal.kind) {
        case 'serverUnreachable':
          return 'serverUnreachable'
        case 'sessionExpired':
          // The API layer has already sent the organizer to the login page.
          return 'settled'
        case 'notInPreparation':
          setPageBanner({ tone: 'error', text: NOT_IN_PREPARATION })
          break
        case 'emptyMenu':
          setPageBanner({ tone: 'error', text: ADD_AN_ITEM_FIRST })
          break
        case 'changedMeanwhile':
          setPageBanner({ tone: 'error', text: EVENT_CHANGED_MEANWHILE })
          break
        case 'eventGone':
          break
      }
    }
    // Awaited: the confirmation stays pending until the event is read again, so that the button to open never shows meanwhile.
    await reload(self).catch(() => setLoaded({ kind: 'failed' }))
    return 'settled'
  }

  async function closeTheStand(link: ApiLink, self: ApiLink): Promise<StandClosingOutcome> {
    let response
    try {
      response = await followLink(link)
    } catch {
      return 'serverUnreachable'
    }
    if (response.status >= 200 && response.status < 300) {
      setPageBanner({ tone: 'success', text: STAND_CLOSED })
    } else {
      const refusal = standClosingRefusalOf(response)
      switch (refusal.kind) {
        case 'serverUnreachable':
          return 'serverUnreachable'
        case 'sessionExpired':
          // The API layer has already sent the organizer to the login page.
          return 'settled'
        case 'standClosed':
          setPageBanner({ tone: 'error', text: ALREADY_CLOSED })
          break
        case 'changedMeanwhile':
          setPageBanner({ tone: 'error', text: EVENT_CHANGED_MEANWHILE })
          break
        case 'eventGone':
          break
      }
    }
    // Awaited: the dialog stays until the event is read again, so that the button to close never shows meanwhile.
    await reload(self).catch(() => setLoaded({ kind: 'failed' }))
    return 'settled'
  }

  async function reloadSafely(self: ApiLink): Promise<ReloadOutcome> {
    try {
      return await reload(self)
    } catch {
      return { kind: 'failed' }
    }
  }

  async function copyAStandSetup(
    entry: StandSetupToCopyView,
    link: ApiLink,
    self: ApiLink,
  ): Promise<StandSetupCopyOutcome> {
    let response
    try {
      response = await followLink(link)
    } catch {
      return 'serverUnreachable'
    }
    if (response.status >= 200 && response.status < 300) {
      const reloaded = await reloadSafely(self)
      if (reloaded.kind === 'reloaded') setPageBanner({ tone: 'success', text: standSetupCopied(entry.name) })
      if (reloaded.kind === 'failed') setPageBanner({ tone: 'error', text: RELOAD_FAILED })
      return 'settled'
    }
    const refusal = standSetupCopyRefusalOf(response)
    switch (refusal.kind) {
      case 'serverUnreachable':
        return 'serverUnreachable'
      case 'sessionExpired':
        // The API layer has already sent the organizer to the login page.
        return 'settled'
      case 'menuNotEmpty':
        setPageBanner({ tone: 'error', text: MENU_NOT_EMPTY })
        break
      case 'notInPreparation':
        setPageBanner({ tone: 'error', text: SETTINGS_FROZEN })
        break
      case 'changedMeanwhile':
        setPageBanner({ tone: 'error', text: EVENT_CHANGED_MEANWHILE })
        break
      case 'nothingToCopy':
        return chooseAgainOrSettle(self, nothingLeftToCopy(entry.name))
      case 'eventGone':
        // Either event may be gone: once read again, the page shows its own event gone, or the other one is.
        return chooseAgainOrSettle(self, copiedFromNotFound(entry.name))
    }
    // Awaited: the dialog stays until the event is read again, so that what it replaces never shows meanwhile.
    await reloadSafely(self)
    return 'settled'
  }

  // Back to the list when the event read again still offers stand setups to copy; otherwise the page says why.
  async function chooseAgainOrSettle(self: ApiLink, message: string): Promise<StandSetupCopyOutcome> {
    const reloaded = await reloadSafely(self)
    if (reloaded.kind !== 'reloaded') return 'settled'
    if (reloaded.event.standSetupsToCopy.length > 0) {
      return { kind: 'chooseAgain', message: `${message} ${CHOOSE_ANOTHER_EVENT}` }
    }
    setPageBanner({ tone: 'error', text: message })
    return 'settled'
  }

  switch (loaded.kind) {
    case 'loading':
      return <Typography role="status">Chargement de l'événement…</Typography>
    case 'failed':
      return <Banner tone="error">Impossible de joindre le serveur. Réessayez.</Banner>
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
    case 'found': {
      const { event } = loaded
      return (
        <Stack spacing={3}>
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography variant="h1" ref={titleRef} tabIndex={-1}>
              {event.name}
            </Typography>
            <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
              <EventStatusChip status={event.status} />
              {event.closedAt !== undefined && <Typography>Clôturée le {formatDateTime(event.closedAt)}</Typography>}
            </Stack>
            <OpenTheStand
              event={event}
              onStart={() => setPageBanner(null)}
              onConfirm={(link) => openTheStand(link, event._links.self)}
            />
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignSelf: { xs: 'stretch', sm: 'flex-start' }, '&:empty': { display: 'none' } }}
            >
              {event._links.showTheEventReport !== undefined && (
                <Button
                  component={RouterLink}
                  to={eventReportPath(event.id)}
                  state={{ self: event._links.self } satisfies EventPageState}
                  variant={event.status === 'CLOSED' ? 'contained' : 'tonal'}
                  startIcon={<ReceiptLongOutlined aria-hidden />}
                >
                  {event.status === 'CLOSED' ? 'Bilan' : 'Bilan provisoire'}
                </Button>
              )}
              <CloseTheStand
                event={event}
                onStart={() => setPageBanner(null)}
                onConfirm={(link) => closeTheStand(link, event._links.self)}
                onSettled={() => titleRef.current?.focus()}
              />
            </Stack>
          </Stack>
          {pageBanner !== null && <Banner tone={pageBanner.tone}>{pageBanner.text}</Banner>}
          {/* Always the same tree: the menu section must keep its state when the share panel appears. */}
          <Box
            sx={{
              display: 'grid',
              gap: 3,
              gridTemplateColumns: { xs: '1fr', md: event.cashRegisterPath !== undefined ? '1fr 440px' : '1fr' },
              alignItems: 'start',
            }}
          >
            {event.cashRegisterPath !== undefined && (
              <Box sx={{ gridColumn: { md: 2 }, gridRow: { md: 1 }, position: { md: 'sticky' }, top: { md: 2 } }}>
                <ShareCashRegister
                  cashRegisterPath={event.cashRegisterPath}
                  volunteerAccessCode={event.volunteerAccessCode}
                  focusOnMount={focusShare}
                />
              </Box>
            )}
            <Stack spacing={3} sx={{ gridColumn: { md: 1 }, gridRow: { md: 1 }, minWidth: 0 }}>
              <Paper variant="outlined" sx={{ p: 2 }}>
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
                    Date
                  </Typography>
                  <Typography component="dd" sx={{ m: 0 }}>
                    {formatIsoDate(event.date)}
                  </Typography>
                  <Typography component="dt" color="text.secondary">
                    Fond de caisse
                  </Typography>
                  <Typography component="dd" sx={{ m: 0 }}>
                    {formatCents(event.cashFloatCents)}
                  </Typography>
                  <Typography component="dt" color="text.secondary">
                    Code d'accès bénévoles
                  </Typography>
                  <Typography component="dd" variant="h2" sx={{ m: 0, letterSpacing: '0.2em' }}>
                    {event.volunteerAccessCode}
                  </Typography>
                </Box>
              </Paper>
              <CopyAStandSetup
                event={event}
                onStart={() => setPageBanner(null)}
                onConfirm={(entry, link) => copyAStandSetup(entry, link, event._links.self)}
                onSettled={() => titleRef.current?.focus()}
              />
              <PaymentTerminal event={event} reload={reload} />
              <MenuSection event={event} reload={reload} />
            </Stack>
          </Box>
        </Stack>
      )
    }
  }
}
