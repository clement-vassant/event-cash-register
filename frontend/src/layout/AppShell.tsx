import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { ThemeModeToggle } from '../theme/ThemeModeToggle'

type AppShellProps = {
  actions?: ReactNode
  children: ReactNode
}

export function AppShell({ actions, children }: AppShellProps) {
  return (
    <>
      <AppBar>
        <Toolbar>
          {/* Not a heading: each page owns its own <h1>. */}
          <Typography component="span" variant="h2" sx={{ flexGrow: 1 }}>
            Caisse buvette
          </Typography>
          <ThemeModeToggle />
          {actions}
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ p: { xs: 2, sm: 4 }, maxWidth: 1080, mx: 'auto' }}>
        {children}
      </Box>
    </>
  )
}
