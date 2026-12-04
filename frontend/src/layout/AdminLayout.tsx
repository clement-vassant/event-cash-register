import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import Button from '@mui/material/Button'
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { clearSession, LOGIN_PATH, MY_EVENTS_PATH } from '../auth/session'
import { AppShell } from './AppShell'

export function AdminLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const onMyEvents = pathname === MY_EVENTS_PATH || pathname === `${MY_EVENTS_PATH}/`

  // The token is stateless: logging out only forgets it in this tab.
  function logOut() {
    clearSession()
    navigate(LOGIN_PATH, { replace: true })
  }

  return (
    <AppShell
      back={
        onMyEvents ? undefined : (
          <Button component={RouterLink} to={MY_EVENTS_PATH} variant="text" startIcon={<ArrowBackIcon />}>
            Retour à mes événements
          </Button>
        )
      }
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
