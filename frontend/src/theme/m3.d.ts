import type { ColorTokens } from './colorTokens'

declare module '@mui/material/styles' {
  interface Palette {
    m3: ColorTokens
  }
  interface PaletteOptions {
    m3?: ColorTokens
  }
}

declare module '@mui/material/Button' {
  interface ButtonPropsVariantOverrides {
    tonal: true
  }
}
