import { delay, http, HttpResponse, type HttpResponseResolver } from 'msw'

// Fakes of the organizer API, mirroring the back's API contract tests for UC1.
// eventPreparationUnauthorized and eventUnauthorizedOnce stand for a token the back no longer accepts (expired).

export const ORGANIZER_PASSWORD = 'village-fair-2027'

// Every error of the API is an RFC 9457 problem detail.
function problem(status: number, title: string, detail: string, instance: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { title, status, detail, instance, ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

const sessionRequired = (instance: string) =>
  problem(401, 'Organizer session required', 'Log in as the organizer to use this resource.', instance)

export const SESSION_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.fake-organizer-session.signature'
const SESSION_EXPIRES_AT = '2999-01-01T00:00:00Z'

// The front keeps the session token of the tab in sessionStorage; a signed-in organizer has one there.
export function storeSessionToken(token: string = SESSION_TOKEN, expiresAt: string = SESSION_EXPIRES_AT) {
  sessionStorage.setItem('organizerSession', JSON.stringify({ token, expiresAt }))
}

export function storedSessionToken(): string | undefined {
  const stored = sessionStorage.getItem('organizerSession')
  return stored === null ? undefined : (JSON.parse(stored) as { token: string }).token
}

// Like the back: an organizer route answers 401 unless the request carries the session token.
function withSessionToken(resolver: HttpResponseResolver): HttpResponseResolver {
  return (info) =>
    info.request.headers.get('Authorization') === `Bearer ${SESSION_TOKEN}`
      ? resolver(info)
      : sessionRequired(new URL(info.request.url).pathname)
}

export function organizerSession({ signedIn }: { signedIn: boolean }) {
  if (signedIn) storeSessionToken()
  return [
    http.post('/api/organizer/session', async ({ request }) => {
      const { password } = (await request.json()) as { password: string }
      if (password !== ORGANIZER_PASSWORD) {
        return problem(
          401,
          'Wrong organizer password',
          'The organizer password does not match.',
          '/api/organizer/session',
        )
      }
      return HttpResponse.json({ token: SESSION_TOKEN, expiresAt: SESSION_EXPIRES_AT })
    }),
  ]
}

export function signInPending() {
  return http.post('/api/organizer/session', () => delay('infinite'))
}

export type EventPreparationErrorCode =
  | 'EMPTY_EVENT_NAME'
  | 'EVENT_NAME_TOO_LONG'
  | 'NEGATIVE_CASH_FLOAT'
  | 'INVALID_VOLUNTEER_ACCESS_CODE'

export function eventPrepared(id: string) {
  return http.post(
    '/api/events',
    withSessionToken(() => HttpResponse.json({ id }, { status: 201, headers: { Location: `/api/events/${id}` } })),
  )
}

export function eventPreparationRefused(errors: string[]) {
  return http.post(
    '/api/events',
    withSessionToken(() =>
      problem(
        400,
        'Event preparation refused',
        'The event cannot be prepared until every listed error is fixed.',
        '/api/events',
        {
          errors,
        },
      ),
    ),
    { once: true },
  )
}

// What Spring answers when the date (or the JSON) cannot be read: its own problem detail, without the errors list.
export function eventPreparationUnreadable() {
  return http.post(
    '/api/events',
    withSessionToken(() => problem(400, 'Bad Request', 'Failed to read request', '/api/events')),
  )
}

export function eventPreparationUnauthorized() {
  return http.post('/api/events', () => sessionRequired('/api/events'))
}

export function eventPreparationServerError() {
  return http.post('/api/events', () => new HttpResponse(null, { status: 500 }))
}

export function eventPreparationNetworkError() {
  return http.post('/api/events', () => HttpResponse.error())
}

export function eventPreparationPending() {
  return http.post('/api/events', () => delay('infinite'))
}

export type EventView = {
  id: string
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
  status: 'IN_PREPARATION'
}

export const villageFair: EventView = {
  id: '6f1d0c2e-9b7a-4c55-8e2f-3a1b2c4d5e6f',
  name: 'Village fair',
  date: '2027-06-14',
  cashFloatCents: 15000,
  volunteerAccessCode: '4821',
  status: 'IN_PREPARATION',
}

export function eventFound(event: EventView) {
  return http.get(
    `/api/events/${event.id}`,
    withSessionToken(() => HttpResponse.json(event)),
  )
}

export function eventNotFound(id: string) {
  return http.get(
    `/api/events/${id}`,
    withSessionToken(() => problem(404, 'Event not found', `No event has the id ${id}.`, `/api/events/${id}`)),
  )
}

export function eventUnauthorizedOnce(id: string) {
  return http.get(`/api/events/${id}`, () => sessionRequired(`/api/events/${id}`), { once: true })
}

export function eventLoadFailsOnce(id: string) {
  return http.get(`/api/events/${id}`, () => new HttpResponse(null, { status: 503 }), { once: true })
}

export function eventLoadPending(id: string) {
  return http.get(`/api/events/${id}`, () => delay('infinite'))
}
