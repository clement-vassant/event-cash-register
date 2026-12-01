import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { organizerApi } from '../api/organizerApi'
import { LOGIN_PATH, type LoginState } from './session'

type SessionCheck = 'checking' | 'signedIn' | 'signedOut'

export function RequireOrganizer({ children }: { children: ReactNode }) {
  const location = useLocation()
  const [session, setSession] = useState<SessionCheck>('checking')

  useEffect(() => {
    let active = true
    organizerApi
      .checkSession()
      .then((response) => active && setSession(response.status === 204 ? 'signedIn' : 'signedOut'))
      .catch(() => active && setSession('signedOut'))
    return () => {
      active = false
    }
  }, [])

  if (session === 'checking') return null
  if (session === 'signedOut') {
    const state: LoginState = { from: location.pathname }
    return <Navigate to={LOGIN_PATH} replace state={state} />
  }
  return <>{children}</>
}
