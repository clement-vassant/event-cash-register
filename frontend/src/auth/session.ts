export const LOGIN_PATH = '/admin/login'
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
  return NEW_EVENT_PATH
}

// sessionStorage rather than localStorage: the session survives a reload but ends with the tab.
const STORAGE_KEY = 'organizerSession'

export type OrganizerSession = { token: string; expiresAt: string }

export function storeSession(session: OrganizerSession) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession() {
  sessionStorage.removeItem(STORAGE_KEY)
}

function storedSession(): OrganizerSession | undefined {
  const stored = sessionStorage.getItem(STORAGE_KEY)
  if (stored === null) return undefined
  try {
    const session = JSON.parse(stored) as Partial<OrganizerSession>
    if (typeof session.token === 'string' && typeof session.expiresAt === 'string') {
      return { token: session.token, expiresAt: session.expiresAt }
    }
  } catch {
    // An unreadable entry is no session.
  }
  return undefined
}

// The token is forgotten once past its expiry, so that an admin page asks for the password before the
// organizer fills in a form the back would refuse anyway.
export function sessionToken(): string | undefined {
  const session = storedSession()
  if (session === undefined || !(Date.parse(session.expiresAt) > Date.now())) {
    clearSession()
    return undefined
  }
  return session.token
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
