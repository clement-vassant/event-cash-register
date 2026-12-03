import { ThemeProvider, type Theme } from '@mui/material/styles'
import type { ReactNode } from 'react'

const TOUCH_TARGET = 56

// Volunteers tap while standing and in a hurry: every control in their screens gets a larger target.
function volunteerTheme(outer: Theme): Theme {
  return {
    ...outer,
    components: {
      ...outer.components,
      MuiButton: {
        ...outer.components?.MuiButton,
        styleOverrides: {
          root: { borderRadius: 28, minHeight: TOUCH_TARGET, paddingInline: 24, fontSize: '1.0625rem' },
        },
      },
      MuiIconButton: { styleOverrides: { root: { width: TOUCH_TARGET, height: TOUCH_TARGET } } },
      MuiToggleButton: { styleOverrides: { root: { minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET } } },
      MuiRadio: { styleOverrides: { root: { padding: 16 } } },
      MuiCheckbox: { styleOverrides: { root: { padding: 16 } } },
    },
  }
}

export function VolunteerScope({ children }: { children: ReactNode }) {
  return <ThemeProvider theme={volunteerTheme}>{children}</ThemeProvider>
}
