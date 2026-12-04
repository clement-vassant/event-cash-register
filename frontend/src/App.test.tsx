import { screen, within } from '@testing-library/react'
import { eventsListed, organizerSession, villageFairSummary } from './test/organizerApi'
import { currentPath, renderAppAt } from './test/renderApp'
import { server } from './test/server'

describe('Routes', () => {
  it.each(['/', '/admin'])('opens "Mes événements" at %s', async (address) => {
    server.use(...organizerSession({ signedIn: true }), eventsListed([villageFairSummary]))

    renderAppAt(address)

    expect(await screen.findByRole('heading', { level: 1, name: 'Mes événements' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/events')
  })

  it('shows "Page introuvable" for an unknown address', async () => {
    renderAppAt('/somewhere/else')

    expect(await screen.findByText('Page introuvable')).toBeInTheDocument()
  })

  it.each(['/admin/login', '/somewhere/else'])('shows the application name in the top app bar at %s', async (address) => {
    renderAppAt(address)

    expect(within(await screen.findByRole('banner')).getByText('Caisse buvette')).toBeInTheDocument()
  })
})
