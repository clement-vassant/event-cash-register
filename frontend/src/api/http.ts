// Thin fetch wrapper: sends the organizer's session token, and handles a refused one for every screen.

import { sessionExpired, sessionToken } from '../auth/session'

export type ApiResponse = { status: number; body: unknown }

export class NetworkError extends Error {}

type RequestOptions = { authenticated?: boolean }

export async function request(
  method: string,
  path: string,
  body?: unknown,
  { authenticated = true }: RequestOptions = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (authenticated) {
    const token = sessionToken()
    if (token !== undefined) headers['Authorization'] = `Bearer ${token}`
  }
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new NetworkError(`${method} ${path} could not reach the server`)
  }
  // No token, an expired or an invalid one: the organizer has to log in again, whatever the screen.
  if (authenticated && response.status === 401) sessionExpired()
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
