import AddIcon from '@mui/icons-material/Add'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemButton from '@mui/material/ListItemButton'
import ListItemText from '@mui/material/ListItemText'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useCallback, useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { organizerApi, type EventSummaryView, type MyEvents } from '../api/organizerApi'
import { NEW_EVENT_PATH } from '../auth/session'
import { formatIsoDate } from '../format/dates'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { Banner } from '../ui/Banner'
import type { EventPageState } from './EventPage'

type Loaded = { kind: 'loading' } | { kind: 'listed'; myEvents: MyEvents } | { kind: 'failed' }

const STATUS_LABELS: Record<EventSummaryView['status'], string> = {
  IN_PREPARATION: 'En préparation',
}

export function MyEventsPage() {
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useDocumentTitle('Mes événements')

  useEffect(() => {
    let active = true
    organizerApi
      .listMyEvents()
      .then((response) => {
        if (!active) return
        if (response.status === 200) setLoaded({ kind: 'listed', myEvents: response.body as MyEvents })
        // On 401, the API layer has already sent the organizer to the login page.
        else if (response.status !== 401) setLoaded({ kind: 'failed' })
      })
      .catch(() => active && setLoaded({ kind: 'failed' }))
    return () => {
      active = false
    }
  }, [attempt])

  const retry = useCallback(() => {
    setLoaded({ kind: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  const canPrepare = loaded.kind === 'listed' && loaded.myEvents._links.prepareAnEvent !== undefined
  const events = loaded.kind === 'listed' ? loaded.myEvents.events : []

  return (
    <Stack spacing={3}>
      <Stack
        direction="row"
        spacing={2}
        sx={{
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
        }}
      >
        <Typography variant="h1">Mes événements</Typography>
        {canPrepare && events.length > 0 && (
          <Button component={RouterLink} to={NEW_EVENT_PATH} variant="contained" startIcon={<AddIcon />}>
            Nouvel événement
          </Button>
        )}
      </Stack>
      {loaded.kind === 'loading' && <Typography role="status">Chargement des événements…</Typography>}
      {loaded.kind === 'failed' && (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Banner tone="error">Impossible de joindre le serveur. Réessayez.</Banner>
          <Button variant="outlined" onClick={retry}>
            Réessayer
          </Button>
        </Stack>
      )}
      {loaded.kind === 'listed' && events.length === 0 && (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography>Aucun événement pour l'instant.</Typography>
          {canPrepare && (
            <Button component={RouterLink} to={NEW_EVENT_PATH} variant="contained" startIcon={<AddIcon />}>
              Préparer un événement
            </Button>
          )}
        </Stack>
      )}
      {events.length > 0 && (
        <Paper variant="outlined">
          <List aria-label="Mes événements" disablePadding>
            {events.map((event) => (
              <ListItem key={event.id} disablePadding divider>
                <ListItemButton
                  component={RouterLink}
                  to={`/admin/events/${encodeURIComponent(event.id)}`}
                  state={{ self: event._links.self } satisfies EventPageState}
                  sx={{ minHeight: 48 }}
                >
                  <ListItemText primary={event.name} secondary={formatIsoDate(event.date)} />
                  <Chip label={STATUS_LABELS[event.status]} color="preparation" />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}
    </Stack>
  )
}
