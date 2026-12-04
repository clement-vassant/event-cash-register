import { screen, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  eventsListed,
  organizerSession,
  ORGANIZER_PASSWORD,
  signInPending,
  storedSessionToken,
  villageFairSummary,
} from '../test/organizerApi'
import { passwordField, signIn } from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, server } from '../test/server'

describe('Login page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: false }), eventsListed([villageFairSummary])))

  it('is titled "Connexion organisateur"', async () => {
    renderAppAt('/admin/login')

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })).toBeInTheDocument()
  })

  it('names the browser tab "Connexion – Caisse buvette"', async () => {
    renderAppAt('/admin/login')

    await waitFor(() => expect(document.title).toBe('Connexion – Caisse buvette'))
  })

  it('hides the password while the organizer types it', async () => {
    renderAppAt('/admin/login')

    expect(await screen.findByLabelText('Mot de passe')).toHaveAttribute('type', 'password')
  })

  it('sends the typed password to the API', async () => {
    const { user } = renderAppAt('/admin/login')

    await signIn(user, ORGANIZER_PASSWORD)

    await screen.findByRole('heading', { level: 1, name: 'Mes événements' })
    expect(await lastRequestTo('POST', '/api/organizer/session').json()).toEqual({
      password: ORGANIZER_PASSWORD,
    })
  })

  it('opens "Mes événements" once the password is accepted', async () => {
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Mes événements' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/events')
  })

  it('shows an error under the password field when the password is wrong', async () => {
    const { user } = renderAppAt('/admin/login')

    await signIn(user, 'wrong-password')

    await screen.findByText('Mot de passe incorrect')
    expect(passwordField()).toHaveAccessibleDescription('Mot de passe incorrect')
    expect(passwordField()).toBeInvalid()
  })

  it('empties the password field and puts the focus back on it when the password is wrong', async () => {
    const { user } = renderAppAt('/admin/login')

    await signIn(user, 'wrong-password')

    await screen.findByText('Mot de passe incorrect')
    expect(passwordField()).toHaveValue('')
    await waitFor(() => expect(passwordField()).toHaveFocus())
  })

  it('disables the sign-in button, labelled "Connexion…", while the password is checked', async () => {
    server.use(signInPending())
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    expect(await screen.findByRole('button', { name: 'Connexion…' })).toBeDisabled()
  })

  it('shows "Impossible de joindre le serveur. Réessayez." and stays signed out when the answer carries no token', async () => {
    server.use(http.post('/api/organizer/session', () => HttpResponse.json({})))
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur. Réessayez.')
    expect(storedSessionToken()).toBeUndefined()
  })

  it.each([
    ['the server fails', () => new HttpResponse(null, { status: 500 })],
    ['the server cannot be reached', () => HttpResponse.error()],
  ])('shows "Impossible de joindre le serveur. Réessayez." when %s', async (_, answer) => {
    server.use(http.post('/api/organizer/session', answer))
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur. Réessayez.')
  })
})
