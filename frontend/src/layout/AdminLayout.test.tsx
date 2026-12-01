import { screen, within } from '@testing-library/react'
import { organizerSession } from '../test/organizerApi'
import { currentPath, renderAppAt } from '../test/renderApp'
import { requestsTo, server } from '../test/server'

describe('Admin layout', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  it('shows the application name in the banner', async () => {
    renderAppAt('/admin/events/new')

    expect(within(await screen.findByRole('banner')).getByText('Caisse buvette')).toBeInTheDocument()
  })

  it('keeps the only page title for the page itself, not for the application name', async () => {
    renderAppAt('/admin/events/new')

    await screen.findByRole('banner')
    expect(screen.getAllByRole('heading', { level: 1 }).map((heading) => heading.textContent)).toEqual([
      'Nouvel événement',
    ])
  })

  it('logs the organizer out', async () => {
    const { user } = renderAppAt('/admin/events/new')

    await user.click(await screen.findByRole('button', { name: 'Se déconnecter' }))

    await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })
    expect(requestsTo('DELETE', '/api/organizer/session')).toHaveLength(1)
  })

  it('shows the login page, without the session expiry message, after logging out', async () => {
    const { user } = renderAppAt('/admin/events/new')

    await user.click(await screen.findByRole('button', { name: 'Se déconnecter' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/login')
    expect(screen.queryByText('Votre session a expiré, reconnectez-vous')).not.toBeInTheDocument()
  })
})
