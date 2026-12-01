// Thin fetch wrapper: same-origin session cookie, and Spring's SPA CSRF protection
// (the back sets the XSRF-TOKEN cookie, the front echoes it in the X-XSRF-TOKEN header).

export type ApiResponse = { status: number; body: unknown }

export class NetworkError extends Error {}

function xsrfToken(): string | undefined {
  // Read on every request: Spring renews the token when the organizer logs in.
  return document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
    ?.slice('XSRF-TOKEN='.length)
}

export async function request(method: string, path: string, body?: unknown): Promise<ApiResponse> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = xsrfToken()
  if (method !== 'GET' && token !== undefined) headers['X-XSRF-TOKEN'] = decodeURIComponent(token)
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new NetworkError(`${method} ${path} could not reach the server`)
  }
  const text = await response.text()
  let parsed: unknown = null
  if (text !== '') {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
  }
  return { status: response.status, body: parsed }
}
