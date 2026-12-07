import { createTheme, type Theme } from '@mui/material/styles'
import { darkTokens, lightTokens, type ColorTokens } from './colorTokens'

function paletteFrom(tokens: ColorTokens) {
  return {
    primary: { main: tokens.primary, contrastText: tokens.onPrimary },
    error: { main: tokens.error, contrastText: tokens.onError },
    background: { default: tokens.surface, paper: tokens.surfaceContainerLow },
    text: { primary: tokens.onSurface, secondary: tokens.onSurfaceVariant },
    divider: tokens.outlineVariant,
    preparation: { main: tokens.preparation, contrastText: tokens.onPreparation },
    open: { main: tokens.open, contrastText: tokens.onOpen },
    // The top app bar sits on surfaceContainer in both modes (MUI would use grey or background.paper).
    AppBar: { defaultBg: tokens.surfaceContainer, darkBg: tokens.surfaceContainer, darkColor: tokens.onSurface },
    m3: tokens,
  }
}

const m3 = (theme: Theme) => theme.vars?.palette.m3 ?? theme.palette.m3

export const appTheme = createTheme({
  cssVariables: { colorSchemeSelector: '[data-color-scheme="%s"]' },
  colorSchemes: {
    light: { palette: paletteFrom(lightTokens) },
    dark: { palette: paletteFrom(darkTokens) },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: 'Roboto, system-ui, sans-serif',
    h1: { fontSize: '1.75rem', lineHeight: '2.25rem', fontWeight: 400 },
    h2: { fontSize: '1.375rem', lineHeight: '1.75rem', fontWeight: 500 },
    h3: { fontSize: '1.125rem', lineHeight: '1.5rem', fontWeight: 500 },
    body1: { fontSize: '1rem', lineHeight: '1.5rem' },
    body2: { fontSize: '0.875rem', lineHeight: '1.25rem' },
    button: { fontSize: '0.9375rem', fontWeight: 500, textTransform: 'none' },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 20, minHeight: 48, paddingInline: 24 } },
      variants: [
        {
          props: { variant: 'tonal' },
          style: ({ theme }) => ({
            backgroundColor: m3(theme).secondaryContainer,
            color: m3(theme).onSecondaryContainer,
            '&:hover': { backgroundColor: m3(theme).secondaryContainer, filter: 'brightness(0.95)' },
            '&.Mui-focusVisible': { outline: `2px solid ${m3(theme).primary}`, outlineOffset: 2 },
            '&.Mui-disabled': {
              backgroundColor: (theme.vars ?? theme).palette.action.disabledBackground,
              color: (theme.vars ?? theme).palette.action.disabled,
            },
          }),
        },
      ],
    },
    MuiIconButton: { styleOverrides: { root: { width: 48, height: 48 } } },
    MuiTextField: { defaultProps: { variant: 'outlined', fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: ({ theme }) => ({
          borderRadius: 4,
          fontSize: '1rem',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: m3(theme).outline },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline, &.Mui-error .MuiOutlinedInput-notchedOutline': {
            borderWidth: 2,
          },
        }),
        input: { minHeight: 24 },
      },
    },
    MuiRadio: { styleOverrides: { root: { padding: 12 } } },
    MuiCheckbox: { styleOverrides: { root: { padding: 12 } } },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 12, fontSize: '0.9375rem', fontWeight: 500 },
        icon: { color: 'inherit' },
      },
      variants: [
        {
          props: { variant: 'standard', severity: 'success' },
          style: ({ theme }) => ({ backgroundColor: m3(theme).primaryContainer, color: m3(theme).onPrimaryContainer }),
        },
        {
          props: { variant: 'standard', severity: 'info' },
          style: ({ theme }) => ({ backgroundColor: m3(theme).secondaryContainer, color: m3(theme).onSecondaryContainer }),
        },
        {
          props: { variant: 'standard', severity: 'error' },
          style: ({ theme }) => ({ backgroundColor: m3(theme).errorContainer, color: m3(theme).onErrorContainer }),
        },
      ],
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'default', position: 'sticky' },
    },
    MuiToolbar: { styleOverrides: { root: { minHeight: 64 } } },
    MuiDialog: {
      styleOverrides: {
        paper: ({ theme }) => ({
          borderRadius: 28,
          backgroundColor: m3(theme).surfaceContainerHigh,
          backgroundImage: 'none',
          [theme.breakpoints.down('sm')]: { maxWidth: 312 },
        }),
      },
    },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiChip: { styleOverrides: { root: { borderRadius: 8, height: 32 } } },
  },
})
