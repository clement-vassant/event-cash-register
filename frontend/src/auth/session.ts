import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export const LOGIN_PATH = '/admin/login'
export const NEW_EVENT_PATH = '/admin/events/new'

export type LoginState = { from?: unknown; sessionExpired?: boolean }

// Only an admin page of this application may be reopened after login: never another site ("//…") or the till.
export function safeReturnPath(from: unknown): string {
  if (typeof from === 'string' && from.startsWith('/admin/') && !from.startsWith('//') && from !== LOGIN_PATH) {
    return from
  }
  return NEW_EVENT_PATH
}

export function useSessionExpired() {
  const navigate = useNavigate()
  const location = useLocation()
  return useCallback(() => {
    const state: LoginState = { from: location.pathname, sessionExpired: true }
    navigate(LOGIN_PATH, { replace: true, state })
  }, [navigate, location.pathname])
}
