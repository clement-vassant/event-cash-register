import { render, screen } from '@testing-library/react'
import { App } from './App'

test('shows the application name', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Caisse buvette' })).toBeInTheDocument()
})
