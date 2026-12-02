import { Outlet, useNavigate } from 'react-router-dom'
import { clearSession, LOGIN_PATH } from '../auth/session'

export function AdminLayout() {
  const navigate = useNavigate()

  // The token is stateless: logging out only forgets it in this tab.
  function logOut() {
    clearSession()
    navigate(LOGIN_PATH, { replace: true })
  }

  return (
    <>
      <header className="banner">
        <span className="brand">Caisse buvette</span>
        <button type="button" className="link-button" onClick={logOut}>
          Se déconnecter
        </button>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  )
}
