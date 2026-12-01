import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { organizerApi, type EventView } from '../api/organizerApi'
import { NEW_EVENT_PATH, useSessionExpired } from '../auth/session'
import { formatIsoDate } from '../format/dates'
import { formatCents } from '../format/euros'
import { useDocumentTitle } from '../layout/useDocumentTitle'
import { MenuSection, type ReloadOutcome } from '../menu/MenuSection'

type Loaded = { kind: 'loading' } | { kind: 'found'; event: EventView } | { kind: 'notFound' } | { kind: 'failed' }

const STATUS_LABELS: Record<EventView['status'], string> = {
  IN_PREPARATION: 'En préparation',
  OPEN: 'Buvette ouverte',
  CLOSED: 'Buvette clôturée',
}

export function EventPage() {
  const { eventId = '' } = useParams()
  const sessionExpired = useSessionExpired()
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' })
  const titleRef = useRef<HTMLHeadingElement>(null)

  useDocumentTitle(
    loaded.kind === 'found' ? loaded.event.name : loaded.kind === 'notFound' ? 'Événement introuvable' : null,
  )

  useEffect(() => {
    let active = true
    organizerApi
      .showAnEvent(eventId)
      .then((response) => {
        if (!active) return
        if (response.status === 200) setLoaded({ kind: 'found', event: response.body as EventView })
        else if (response.status === 404) setLoaded({ kind: 'notFound' })
        else if (response.status === 401) sessionExpired()
        else setLoaded({ kind: 'failed' })
      })
      .catch(() => active && setLoaded({ kind: 'failed' }))
    return () => {
      active = false
    }
  }, [eventId, sessionExpired])

  // Read again after a menu change, without going back through the loading state nor moving the focus.
  const reload = useCallback(async (): Promise<ReloadOutcome> => {
    const response = await organizerApi.showAnEvent(eventId)
    if (response.status === 200) {
      const event = response.body as EventView
      setLoaded({ kind: 'found', event })
      return { kind: 'reloaded', event }
    }
    if (response.status === 404) {
      setLoaded({ kind: 'notFound' })
      return { kind: 'handled' }
    }
    if (response.status === 401) {
      sessionExpired()
      return { kind: 'handled' }
    }
    return { kind: 'failed' }
  }, [eventId, sessionExpired])

  useEffect(() => {
    if (loaded.kind === 'found') titleRef.current?.focus()
  }, [loaded.kind])

  switch (loaded.kind) {
    case 'loading':
      return <p role="status">Chargement de l'événement…</p>
    case 'failed':
      return (
        <p role="alert" className="alert">
          Impossible de joindre le serveur. Réessayez.
        </p>
      )
    case 'notFound':
      return (
        <>
          <h1>Événement introuvable</h1>
          <p>Cet événement n'existe pas ou plus. Vérifiez le lien.</p>
          <Link to={NEW_EVENT_PATH}>Préparer un nouvel événement</Link>
        </>
      )
    case 'found': {
      const { event } = loaded
      return (
        <>
          <h1 ref={titleRef} tabIndex={-1}>
            {event.name}
          </h1>
          <p className={`badge badge--${event.status.toLowerCase()}`}>{STATUS_LABELS[event.status]}</p>
          <dl className="details">
            <div>
              <dt>Date</dt>
              <dd>{formatIsoDate(event.date)}</dd>
            </div>
            <div>
              <dt>Fond de caisse</dt>
              <dd>{formatCents(event.cashFloatCents)}</dd>
            </div>
            <div className="access-code">
              <dt>Code d'accès bénévoles</dt>
              <dd>{event.volunteerAccessCode}</dd>
            </div>
          </dl>
          <MenuSection event={event} reload={reload} />
        </>
      )
    }
  }
}
