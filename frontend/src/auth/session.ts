export const LOGIN_PATH = '/admin/login'
export const MY_EVENTS_PATH = '/admin/events'
export const NEW_EVENT_PATH = '/admin/events/new'

export type LoginState = { from?: unknown; sessionExpired?: boolean }

// Only an admin page of this application may be reopened after login: never another site ("//…") or the till.
export function safeReturnPath(from: unknown): string {
  if (
    typeof from === 'string' &&
    from.startsWith('/admin/') &&
    !from.startsWith('//') &&
    from.split('?')[0] !== LOGIN_PATH
  ) {
    return from
  }
  return MY_EVENTS_PATH
}

// sessionStorage rather than localStorage: the session survives a reload but ends with the tab.
// Only the back judges the token (expiry included): its 401 sends the organizer to the login page.
const STORAGE_KEY = 'organizerSession'

export function storeSessionToken(token: string) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token }))
}

export function clearSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}

export function sessionToken(): string | undefined {
  const stored = sessionStorage.getItem(STORAGE_KEY)
  if (stored === null) return undefined
  try {
    const { token } = JSON.parse(stored) as { token?: unknown }
    if (typeof token === 'string' && token !== '') return token
  } catch {
    // An unreadable entry is no session.
  }
  return undefined
}

type SessionExpiredListener = () => void

const sessionExpiredListeners = new Set<SessionExpiredListener>()

export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener)
  return () => sessionExpiredListeners.delete(listener)
}

export function sessionExpired() {
  clearSession()
  sessionExpiredListeners.forEach((listener) => listener())
}
