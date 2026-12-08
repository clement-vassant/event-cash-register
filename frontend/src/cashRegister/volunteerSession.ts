// localStorage rather than sessionStorage: a volunteer who closes the tab comes back without the code.
// Only the back judges the token (expiry included): the front forgets it once refused.
const sessionKey = (eventId: string) => `volunteerSession:${eventId}`

export function storeVolunteerToken(eventId: string, token: string) {
  localStorage.setItem(sessionKey(eventId), JSON.stringify({ token }))
}

export function forgetVolunteerToken(eventId: string) {
  localStorage.removeItem(sessionKey(eventId))
}

export function volunteerToken(eventId: string): string | undefined {
  const stored = localStorage.getItem(sessionKey(eventId))
  if (stored === null) return undefined
  try {
    const { token } = JSON.parse(stored) as { token?: unknown }
    if (typeof token === 'string' && token !== '') return token
  } catch {
    // An unreadable entry is no session.
  }
  return undefined
}

// Lets the back count the wrong codes of one phone: drawn once per browser, then sent with every code.
const DEVICE_KEY = 'volunteerDevice'

export function volunteerDevice(): string {
  const kept = localStorage.getItem(DEVICE_KEY)
  if (kept !== null && kept !== '') return kept
  const deviceId = randomUuid()
  localStorage.setItem(DEVICE_KEY, deviceId)
  return deviceId
}

// crypto.randomUUID() exists only in a secure context (HTTPS or localhost), and the cash register
// may be served over plain HTTP (the e2e stack reaches http://frontend): getRandomValues works everywhere.
export function randomUuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
