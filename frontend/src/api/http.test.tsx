import { cleanup, screen } from '@testing-library/react'
import {
  eventFound,
  eventPrepared,
  eventsListed,
  organizerSession,
  PREPARE_AN_EVENT_HREF,
  SESSION_TOKEN,
  storedSessionToken,
  villageFair,
  villageFairSummary,
} from '../test/organizerApi'
import { prepareEvent, signIn } from '../test/organizerScreens'
import { renderAppAt } from '../test/renderApp'
import { lastRequestTo, server } from '../test/server'

describe('Session token', () => {
  it('sends the session token received at login with the next API calls', async () => {
    server.use(
      ...organizerSession({ signedIn: false }),
      eventsListed([]),
      eventPrepared(villageFair.id, PREPARE_AN_EVENT_HREF),
      ...eventFound(villageFair),
    )
    const { user } = renderAppAt('/admin/login')
    await signIn(user)
    await user.click(await screen.findByRole('link', { name: 'Préparer un événement' }))

    await prepareEvent(user)

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(lastRequestTo('POST', PREPARE_AN_EVENT_HREF).headers.get('Authorization')).toBe(`Bearer ${SESSION_TOKEN}`)
    expect(lastRequestTo('GET', `/api/events/${villageFair.id}`).headers.get('Authorization')).toBe(
      `Bearer ${SESSION_TOKEN}`,
    )
  })

  it('sends no session token with the login request', async () => {
    server.use(...organizerSession({ signedIn: true }), eventsListed([villageFairSummary]))
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    await screen.findByRole('heading', { level: 1, name: 'Mes événements' })
    expect(lastRequestTo('POST', '/api/organizer/session').headers.get('Authorization')).toBeNull()
  })

  it('keeps the organizer signed in when the app is opened again in the same tab', async () => {
    server.use(...organizerSession({ signedIn: false }), eventsListed([villageFairSummary]))
    const { user } = renderAppAt('/admin/login')
    await signIn(user)
    await screen.findByRole('heading', { level: 1, name: 'Mes événements' })
    cleanup()

    renderAppAt('/admin/events/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
    expect(storedSessionToken()).toBe(SESSION_TOKEN)
  })
})
