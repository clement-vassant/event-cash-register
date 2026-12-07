import type { PaletteColor, PaletteColorOptions } from '@mui/material/styles'
import type { ColorTokens } from './colorTokens'

declare module '@mui/material/styles' {
  interface Palette {
    m3: ColorTokens
    preparation: PaletteColor
    open: PaletteColor
  }
  interface PaletteOptions {
    m3?: ColorTokens
    preparation?: PaletteColorOptions
    open?: PaletteColorOptions
  }
}

declare module '@mui/material/Chip' {
  interface ChipPropsColorOverrides {
    preparation: true
    open: true
  }
}

declare module '@mui/material/Button' {
  interface ButtonPropsVariantOverrides {
    tonal: true
  }
}
