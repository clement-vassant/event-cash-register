import { render, screen, within } from '@testing-library/react'
import { App } from './App'
import { AppThemeProvider } from './theme/AppThemeProvider'

test('shows the application name', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Caisse buvette' })).toBeInTheDocument()
})

test('shows the application name in the top app bar', () => {
  render(
    <AppThemeProvider>
      <App />
    </AppThemeProvider>,
  )
  expect(within(screen.getByRole('banner')).getByText('Caisse buvette')).toBeInTheDocument()
})
