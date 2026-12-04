import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom'
import { followLink, type Link as ApiLink } from '../api/links'
import { organizerApi, type EventView } from '../api/organizerApi'
import { MY_EVENTS_PATH } from '../auth/session'
import { formatIsoDate } from '../format/dates'
import { formatCents } from '../format/euros'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { MenuSection, type ReloadOutcome } from '../menu/MenuSection'
import { Banner } from '../ui/Banner'

export type EventPageState = { self?: ApiLink }

type Loaded = { kind: 'loading' } | { kind: 'found'; event: EventView } | { kind: 'notFound' } | { kind: 'failed' }

const STATUS_LABELS: Record<EventView['status'], string> = {
  IN_PREPARATION: 'En préparation',
}

export function EventPage() {
  const { eventId = '' } = useParams()
  // Opened from "Mes événements", the page follows the event's own link; opened from its address, it only knows the id.
  const self = (useLocation().state as EventPageState | null)?.self
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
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
            <Chip label={STATUS_LABELS[event.status]} color="preparation" />
          </Stack>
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
          <MenuSection event={event} reload={reload} />
        </Stack>
      )
    }
  }
}
