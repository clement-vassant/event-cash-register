import { screen } from '@testing-library/react'
import {
  eventFound,
  eventPreparationUnauthorized,
  eventsListed,
  eventUnauthorizedOnce,
  organizerSession,
  storedSessionToken,
  storeSessionToken,
  villageFair,
  villageFairSummary,
} from '../test/organizerApi'
import { prepareEvent, signIn } from '../test/organizerScreens'
import { currentAddress, currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const eventResource = `/api/events/${villageFair.id}`

describe('Admin pages', () => {
  it('redirects an organizer without a session token to the login page', async () => {
    server.use(...organizerSession({ signedIn: false }))

    renderAppAt('/admin/events/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/login')
  })

  it('does not call the API before the organizer has a session token', async () => {
    server.use(...organizerSession({ signedIn: false }), ...eventFound(villageFair))

    renderAppAt(eventPage)

    await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })
    expect(requestsTo('GET', eventResource)).toHaveLength(0)
  })

  it('does not talk about an expired session to an organizer who was not signed in', async () => {
    server.use(...organizerSession({ signedIn: false }))

    renderAppAt('/admin/events/new')

    await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })
    expect(screen.queryByText('Votre session a expiré, reconnectez-vous')).not.toBeInTheDocument()
  })

  it('leaves it to the back to refuse a stored session token the organizer no longer has the right to', async () => {
    server.use(...organizerSession({ signedIn: false }), ...eventFound(villageFair))
    storeSessionToken('token-refused-by-the-back')

    renderAppAt(eventPage)

    expect(await screen.findByText('Votre session a expiré, reconnectez-vous')).toBeInTheDocument()
    expect(lastRequestTo('GET', eventResource).headers.get('Authorization')).toBe('Bearer token-refused-by-the-back')
    expect(storedSessionToken()).toBeUndefined()
  })

  it('returns to the requested page after logging in', async () => {
    server.use(...organizerSession({ signedIn: false }), ...eventFound(villageFair))
    const { user } = renderAppAt(eventPage)

    await signIn(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
    expect(currentPath()).toBe(eventPage)
  })

  it('returns to the requested page with its query string after logging in', async () => {
    server.use(...organizerSession({ signedIn: false }), ...eventFound(villageFair))
    const { user } = renderAppAt(`${eventPage}?from=menu`)

    await signIn(user)

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(currentAddress()).toBe(`${eventPage}?from=menu`)
  })

  it.each(['https://phishing.example/admin/', '//phishing.example/admin/', '/caisse/42'])(
    'opens "Mes événements" after logging in when the page to return to, %s, is not an admin page',
    async (from) => {
      server.use(...organizerSession({ signedIn: false }), eventsListed([villageFairSummary]))
      const { user } = renderAppAt('/admin/login', { from })

      await signIn(user)

      expect(await screen.findByRole('heading', { level: 1, name: 'Mes événements' })).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/events')
    },
  )

  describe('when the API answers 401 while the organizer uses the admin', () => {
    it('tells the organizer the session expired on the login page', async () => {
      server.use(...organizerSession({ signedIn: true }), eventPreparationUnauthorized())
      const { user } = renderAppAt('/admin/events/new')

      await prepareEvent(user)

      expect(await screen.findByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
    })

    it('forgets the session token', async () => {
      server.use(...organizerSession({ signedIn: true }), eventPreparationUnauthorized())
      const { user } = renderAppAt('/admin/events/new')

      await prepareEvent(user)

      await screen.findByText('Votre session a expiré, reconnectez-vous')
      expect(storedSessionToken()).toBeUndefined()
    })

    it('redirects to login and comes back to the event page after login', async () => {
      server.use(
        ...organizerSession({ signedIn: true }),
        eventUnauthorizedOnce(villageFair.id),
        ...eventFound(villageFair),
      )
      const { user } = renderAppAt(`${eventPage}?from=menu`)
      await screen.findByText('Votre session a expiré, reconnectez-vous')

      await signIn(user)

      expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
      expect(currentAddress()).toBe(`${eventPage}?from=menu`)
    })
  })
})
