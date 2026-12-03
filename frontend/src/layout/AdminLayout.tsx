import Button from '@mui/material/Button'
import { Outlet, useNavigate } from 'react-router-dom'
import { clearSession, LOGIN_PATH } from '../auth/session'
import { AppShell } from './AppShell'

export function AdminLayout() {
  const navigate = useNavigate()

  // The token is stateless: logging out only forgets it in this tab.
  function logOut() {
    clearSession()
    navigate(LOGIN_PATH, { replace: true })
  }

  return (
    <AppShell
      actions={
        <Button variant="text" onClick={logOut}>
          Se déconnecter
        </Button>
      }
    >
      <Outlet />
    </AppShell>
  )
}
