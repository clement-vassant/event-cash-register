import { act, render, screen } from '@testing-library/react'
import { AppThemeProvider } from '../theme/AppThemeProvider'
import { Banner } from './Banner'

afterEach(() => {
  vi.useRealTimers()
})

test('announces a success message politely', () => {
  render(
    <AppThemeProvider>
      <Banner tone="success">Article ajouté à la carte.</Banner>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('status')).toHaveTextContent('Article ajouté à la carte.')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('announces an error message assertively', () => {
  render(
    <AppThemeProvider>
      <Banner tone="error">Impossible d’enregistrer l’article. Réessayez.</Banner>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('alert')).toHaveTextContent('Impossible d’enregistrer l’article. Réessayez.')
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('keeps the message displayed over time', () => {
  vi.useFakeTimers()
  render(
    <AppThemeProvider>
      <Banner tone="success">Article ajouté à la carte.</Banner>
    </AppThemeProvider>,
  )

  act(() => {
    vi.advanceTimersByTime(30_000)
  })

  expect(screen.getByRole('status')).toHaveTextContent('Article ajouté à la carte.')
})

test('announces an information message politely', () => {
  render(
    <AppThemeProvider>
      <Banner tone="info">Votre session a expiré. Reconnectez-vous.</Banner>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré. Reconnectez-vous.')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('shows its action next to the message', () => {
  render(
    <AppThemeProvider>
      <Banner tone="success" action={<button type="button">Annuler la vente</button>}>
        Vente enregistrée
      </Banner>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('status')).toHaveTextContent('Vente enregistrée')
  expect(screen.getByRole('button', { name: 'Annuler la vente' })).toBeInTheDocument()
})

test.each([
  ['success', 'status', 'Vente enregistrée'],
  ['info', 'status', 'Votre session a expiré. Reconnectez-vous.'],
  ['error', 'alert', 'Impossible d’enregistrer l’article. Réessayez.'],
] as const)('keeps the action of a %s banner out of its %s, which reads the message only', (tone, role, message) => {
  render(
    <AppThemeProvider>
      <Banner tone={tone} action={<button type="button">Réessayer</button>}>
        {message}
      </Banner>
    </AppThemeProvider>,
  )

  const announced = screen.getByRole(role)
  expect(announced.textContent).toBe(message)
  expect(announced).not.toContainElement(screen.getByRole('button', { name: 'Réessayer' }))
})

test('shows no button without action', () => {
  render(
    <AppThemeProvider>
      <Banner tone="success">Vente enregistrée</Banner>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('status').textContent).toBe('Vente enregistrée')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
