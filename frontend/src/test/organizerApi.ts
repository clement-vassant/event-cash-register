import { delay, http, HttpResponse } from 'msw'

// Fakes of the organizer API, mirroring the back's API contract tests for UC1.

export const ORGANIZER_PASSWORD = 'village-fete-2027'

export function organizerSession({ signedIn }: { signedIn: boolean }) {
  let isSignedIn = signedIn
  return [
    http.get('/api/organizer/session', () =>
      isSignedIn ? new HttpResponse(null, { status: 204 }) : new HttpResponse(null, { status: 401 }),
    ),
    http.post('/api/organizer/session', async ({ request }) => {
      const { password } = (await request.json()) as { password: string }
      if (password !== ORGANIZER_PASSWORD) {
        return new HttpResponse(null, { status: 401 })
      }
      isSignedIn = true
      return new HttpResponse(null, { status: 204 })
    }),
    http.delete('/api/organizer/session', () => {
      isSignedIn = false
      return new HttpResponse(null, { status: 204 })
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
  return http.post('/api/events', () =>
    HttpResponse.json({ id }, { status: 201, headers: { Location: `/api/events/${id}` } }),
  )
}

export function eventPreparationRefused(errors: string[]) {
  return http.post('/api/events', () => HttpResponse.json({ errors }, { status: 400 }), { once: true })
}

// What Spring answers when the date (or the JSON) cannot be read: its own error body, without the errors list.
export function eventPreparationUnreadable() {
  return http.post('/api/events', () =>
    HttpResponse.json(
      { timestamp: '2026-12-01T18:32:55.143Z', status: 400, error: 'Bad Request', path: '/api/events' },
      { status: 400 },
    ),
  )
}

export function eventPreparationUnauthorized() {
  return http.post('/api/events', () => new HttpResponse(null, { status: 401 }))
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
  menu: []
}

export const villageFete: EventView = {
  id: '6f1d0c2e-9b7a-4c55-8e2f-3a1b2c4d5e6f',
  name: 'Fête du village',
  date: '2027-06-14',
  cashFloatCents: 15000,
  volunteerAccessCode: '4821',
  status: 'IN_PREPARATION',
  menu: [],
}

export function eventFound(event: EventView) {
  return http.get(`/api/events/${event.id}`, () => HttpResponse.json(event))
}

export function eventNotFound(id: string) {
  return http.get(`/api/events/${id}`, () => new HttpResponse(null, { status: 404 }))
}

export function eventUnauthorizedOnce(id: string) {
  return http.get(`/api/events/${id}`, () => new HttpResponse(null, { status: 401 }), { once: true })
}

export function eventLoadFailsOnce(id: string) {
  return http.get(`/api/events/${id}`, () => new HttpResponse(null, { status: 503 }), { once: true })
}

export function eventLoadPending(id: string) {
  return http.get(`/api/events/${id}`, () => delay('infinite'))
}
