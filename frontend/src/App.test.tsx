import { screen } from '@testing-library/react'
import { organizerSession } from './test/organizerApi'
import { currentPath, renderAppAt } from './test/renderApp'
import { server } from './test/server'

describe('Routes', () => {
  it('opens the new event form at the root address', async () => {
    server.use(...organizerSession({ signedIn: true }))

    renderAppAt('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/events/new')
  })

  it('shows "Page introuvable" for an unknown address', async () => {
    renderAppAt('/somewhere/else')

    expect(await screen.findByText('Page introuvable')).toBeInTheDocument()
  })
})
