import Button from '@mui/material/Button'
import { render, screen } from '@testing-library/react'
import { AppThemeProvider } from './AppThemeProvider'
import { VolunteerScope } from './VolunteerScope'

test('gives buttons a 56 px touch target on volunteer screens', () => {
  render(
    <AppThemeProvider>
      <VolunteerScope>
        <Button variant="contained">Encaisser</Button>
      </VolunteerScope>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('button', { name: 'Encaisser' })).toHaveStyle({ minHeight: '56px' })
})

test('keeps 48 px buttons on organizer screens', () => {
  render(
    <AppThemeProvider>
      <Button variant="contained">Créer l’événement</Button>
    </AppThemeProvider>,
  )

  expect(screen.getByRole('button', { name: 'Créer l’événement' })).toHaveStyle({ minHeight: '48px' })
})
