import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { eventFound, eventPrepared, organizerSession, villageFair } from '../test/organizerApi'
import { setXsrfCookie } from '../test/cookies'
import { prepareEvent, signIn } from '../test/organizerScreens'
import { renderAppAt } from '../test/renderApp'
import { lastRequestTo, server } from '../test/server'

// Spring's SPA CSRF protection: the back sets the XSRF-TOKEN cookie, the front echoes it in X-XSRF-TOKEN.
describe('XSRF token', () => {
  const token = 'b7c1e2d4-5f60-4a8b-9c3d-2e1f0a9b8c7d'

  it('sends the XSRF token with the login request', async () => {
    server.use(...organizerSession({ signedIn: false }))
    setXsrfCookie(token)
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })
    expect(lastRequestTo('POST', '/api/organizer/session').headers.get('X-XSRF-TOKEN')).toBe(token)
  })

  it('sends the XSRF token with the event preparation request', async () => {
    server.use(...organizerSession({ signedIn: true }), eventPrepared(villageFair.id), eventFound(villageFair))
    setXsrfCookie(token)
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(lastRequestTo('POST', '/api/events').headers.get('X-XSRF-TOKEN')).toBe(token)
  })

  it('sends the XSRF token with the logout request', async () => {
    server.use(...organizerSession({ signedIn: true }))
    setXsrfCookie(token)
    const { user } = renderAppAt('/admin/events/new')

    await user.click(await screen.findByRole('button', { name: 'Se déconnecter' }))

    await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })
    expect(lastRequestTo('DELETE', '/api/organizer/session').headers.get('X-XSRF-TOKEN')).toBe(token)
  })

  it('sends the token renewed by the back after logging in, not the one read before', async () => {
    const renewedToken = 'e3a9d0c1-7b24-4f86-a5e1-0c9d8b7a6f54'
    server.use(...organizerSession({ signedIn: false }), eventPrepared(villageFair.id), eventFound(villageFair))
    setXsrfCookie(token)
    const { user } = renderAppAt('/admin/login')
    await signIn(user)
    await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })

    setXsrfCookie(renewedToken)
    await prepareEvent(user)

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(lastRequestTo('POST', '/api/events').headers.get('X-XSRF-TOKEN')).toBe(renewedToken)
  })

  it('asks the back for a token before logging in when the browser has none yet', async () => {
    server.use(
      // Spring sets the XSRF-TOKEN cookie on any answer; the login page itself is served without calling the API.
      http.get(
        '/api/organizer/session',
        () => {
          setXsrfCookie(token)
          return new HttpResponse(null, { status: 401 })
        },
        { once: true },
      ),
      ...organizerSession({ signedIn: false }),
    )
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })
    expect(lastRequestTo('POST', '/api/organizer/session').headers.get('X-XSRF-TOKEN')).toBe(token)
  })
})
