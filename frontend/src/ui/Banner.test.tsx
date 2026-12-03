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
