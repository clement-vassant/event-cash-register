import { useEffect, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LOGIN_PATH, onSessionExpired, sessionToken, type LoginState } from './session'

export function RequireOrganizer({ children }: { children: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const from = location.pathname + location.search

  useEffect(
    () =>
      onSessionExpired(() => {
        const state: LoginState = { from, sessionExpired: true }
        navigate(LOGIN_PATH, { replace: true, state })
      }),
    [navigate, from],
  )

  if (sessionToken() === undefined) {
    const state: LoginState = { from }
    return <Navigate to={LOGIN_PATH} replace state={state} />
  }
  return <>{children}</>
}
