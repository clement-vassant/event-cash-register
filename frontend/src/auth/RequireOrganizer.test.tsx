import { screen } from '@testing-library/react'
import {
  eventFound,
  eventPreparationUnauthorized,
  eventUnauthorizedOnce,
  organizerSession,
  villageFete,
} from '../test/organizerApi'
import { prepareEvent, signIn } from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { server } from '../test/server'

describe('Admin pages', () => {
  it('redirects an unauthenticated organizer to the login page', async () => {
    server.use(...organizerSession({ signedIn: false }))

    renderAppAt('/admin/events/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/login')
  })

  it('does not talk about an expired session to an organizer who was not signed in', async () => {
    server.use(...organizerSession({ signedIn: false }))

    renderAppAt('/admin/events/new')

    await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })
    expect(screen.queryByText('Votre session a expiré, reconnectez-vous')).not.toBeInTheDocument()
  })

  it('returns to the requested page after logging in', async () => {
    server.use(...organizerSession({ signedIn: false }), eventFound(villageFete))
    const { user } = renderAppAt(`/admin/events/${villageFete.id}`)

    await signIn(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Fête du village' })).toBeInTheDocument()
    expect(currentPath()).toBe(`/admin/events/${villageFete.id}`)
  })

  it.each(['https://phishing.example/admin/', '//phishing.example/admin/', '/caisse/42'])(
    'opens the new event form after logging in when the page to return to, %s, is not an admin page',
    async (from) => {
      server.use(...organizerSession({ signedIn: false }))
      const { user } = renderAppAt('/admin/login', { from })

      await signIn(user)

      expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/events/new')
    },
  )

  it('tells the organizer the session expired when the API answers 401', async () => {
    server.use(...organizerSession({ signedIn: true }), eventPreparationUnauthorized())
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    expect(await screen.findByText('Votre session a expiré, reconnectez-vous')).toHaveAttribute('role', 'status')
    expect(currentPath()).toBe('/admin/login')
  })

  it('returns to the event page after logging in again when the session expired while loading it', async () => {
    server.use(...organizerSession({ signedIn: true }), eventUnauthorizedOnce(villageFete.id), eventFound(villageFete))
    const { user } = renderAppAt(`/admin/events/${villageFete.id}`)
    await screen.findByText('Votre session a expiré, reconnectez-vous')

    await signIn(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Fête du village' })).toBeInTheDocument()
  })
})
