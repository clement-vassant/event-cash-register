import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import IconButton from '@mui/material/IconButton'
import { useColorScheme } from '@mui/material/styles'

export function ThemeModeToggle() {
  const { mode, setMode } = useColorScheme()
  if (!mode) return null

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
