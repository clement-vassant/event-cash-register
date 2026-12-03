import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import IconButton from '@mui/material/IconButton'
import { useColorScheme } from '@mui/material/styles'
import { useEffect } from 'react'
import { darkTokens, lightTokens } from './colorTokens'

export function ThemeModeToggle() {
  const { mode, setMode } = useColorScheme()

  // The app never follows the device: volunteers read it in full sun, where dark is hard to read.
  useEffect(() => {
    if (mode === 'system') setMode('light')
  }, [mode, setMode])

  useEffect(() => {
    if (mode !== 'light' && mode !== 'dark') return
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', mode === 'dark' ? darkTokens.surfaceContainer : lightTokens.surface)
  }, [mode])

  if (!mode || mode === 'system') return null

  const isDark = mode === 'dark'
  return (
    <IconButton
      color="inherit"
      aria-label={isDark ? 'Activer le thème clair' : 'Activer le thème sombre'}
      onClick={() => setMode(isDark ? 'light' : 'dark')}
    >
      {isDark ? <LightModeOutlined aria-hidden /> : <DarkModeOutlined aria-hidden />}
    </IconButton>
  )
}
