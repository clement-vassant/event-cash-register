import Chip from '@mui/material/Chip'
import { render, screen } from '@testing-library/react'
import { AppThemeProvider } from './AppThemeProvider'

test('offers an amber preparation color for the event status chip', () => {
  render(
    <AppThemeProvider>
      <Chip color="preparation" label="En préparation" />
    </AppThemeProvider>,
  )

  expect(screen.getByText('En préparation').closest('.MuiChip-root')).toHaveClass('MuiChip-colorPreparation')
})
