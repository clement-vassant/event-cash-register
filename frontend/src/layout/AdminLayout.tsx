import { Outlet, useNavigate } from 'react-router-dom'
import { organizerApi } from '../api/organizerApi'
import { LOGIN_PATH } from '../auth/session'

export function AdminLayout() {
  const navigate = useNavigate()

  async function logOut() {
    try {
      await organizerApi.logOut()
    } finally {
      navigate(LOGIN_PATH, { replace: true })
    }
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
