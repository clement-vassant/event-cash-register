import { delay, http, HttpResponse } from 'msw'

// Fakes of the volunteer cash register API, mirroring CashRegisterIntegrationTest of the back.
// Both routes are entry points: the front builds them from the event id of the QR code, without any link.

export const VILLAGE_FAIR_ID = '6f1d0c2e-9b7a-4c55-8e2f-3a1b2c4d5e6f'
export const SUMMER_FESTIVAL_ID = '2b7e4a91-3c5d-4f8e-a1b6-9d0c8e7f6a52'
export const UNKNOWN_EVENT_ID = '00000000-0000-0000-0000-000000000000'

export const VILLAGE_FAIR_ACCESS_CODE = '4821'

export const VOLUNTEER_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.fake-volunteer-session-village-fair.signature'
const VOLUNTEER_TOKEN_EXPIRES_AT = '2027-06-14T20:00:00Z'

export const volunteerCashRegisterPage = (eventId: string) => `/caisse/${eventId}`
export const enterTheCashRegisterPath = (eventId: string) => `/api/cash-registers/${eventId}/session`
export const showTheCashRegisterPath = (eventId: string) => `/api/cash-registers/${eventId}`

export type CashRegisterView = {
  eventName: string
  menu: { id: string; name: string; priceCents: number }[]
}

// What the back answers to a volunteer of the village fair: its name and its menu in order, nothing of the organizer.
export const villageFairCashRegister: CashRegisterView = {
  eventName: 'Village fair',
  menu: [
    { id: '3c9a1f52-7d4e-4b8a-9f61-2e5d7c8b4a10', name: 'Lemonade 25 cl', priceCents: 200 },
    { id: 'b4d8e2a6-1c5f-4a9b-8e3d-7a2c6f1b5d30', name: 'Crêpe', priceCents: 250 },
  ],
}

// The front keeps the volunteer session of each event in localStorage, so that it outlives the tab.
export function storeVolunteerToken(eventId: string, token: string = VOLUNTEER_TOKEN) {
  localStorage.setItem(`volunteerSession:${eventId}`, JSON.stringify({ token }))
}

export function storedVolunteerToken(eventId: string): string | undefined {
  const stored = localStorage.getItem(`volunteerSession:${eventId}`)
  return stored === null ? undefined : (JSON.parse(stored) as { token: string }).token
}

// Every error of the API is an RFC 9457 problem detail.
function problem(status: number, title: string, detail: string, instance: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { title, status, detail, instance, ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

export type EntryRefusalCode =
  | 'WRONG_VOLUNTEER_ACCESS_CODE'
  | 'EVENT_NOT_OPEN'
  | 'EVENT_NOT_FOUND'
  | 'TOO_MANY_WRONG_ACCESS_CODES'

// As DomainExceptionHandler answers each refusal to enter: one code, in `errors`.
function entryRefusal(code: EntryRefusalCode, eventId: string) {
  const problems: Record<EntryRefusalCode, [status: number, title: string, detail: string]> = {
    WRONG_VOLUNTEER_ACCESS_CODE: [400, 'Wrong volunteer access code', 'The volunteer access code does not match.'],
    EVENT_NOT_OPEN: [409, 'Event not open', 'The stand of the event is not open.'],
    EVENT_NOT_FOUND: [404, 'Event not found', `No event has the id ${eventId}.`],
    TOO_MANY_WRONG_ACCESS_CODES: [
      429,
      'Too many wrong access codes',
      'Too many wrong access codes were typed: try again in a minute.',
    ],
  }
  const [status, title, detail] = problems[code]
  return problem(status, title, detail, enterTheCashRegisterPath(eventId), { errors: [code] })
}

// An open stand: its access code lets a volunteer in, any other code is a wrong one.
export function standOpen(eventId: string = VILLAGE_FAIR_ID, accessCode: string = VILLAGE_FAIR_ACCESS_CODE) {
  return http.post(enterTheCashRegisterPath(eventId), async ({ request }) => {
    const body = (await request.json()) as { accessCode: string; deviceId: string }
    return body.accessCode === accessCode
      ? HttpResponse.json({ token: VOLUNTEER_TOKEN, expiresAt: VOLUNTEER_TOKEN_EXPIRES_AT })
      : entryRefusal('WRONG_VOLUNTEER_ACCESS_CODE', eventId)
  })
}

export function entryRefused(code: EntryRefusalCode, eventId: string = VILLAGE_FAIR_ID) {
  return http.post(enterTheCashRegisterPath(eventId), () => entryRefusal(code, eventId))
}

export function entryFails(answer: 'serverError' | 'networkError', eventId: string = VILLAGE_FAIR_ID) {
  return http.post(enterTheCashRegisterPath(eventId), () =>
    answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error(),
  )
}

export function entryPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.post(enterTheCashRegisterPath(eventId), () => delay('infinite'))
}

// Like the back: the cash register answers 401 unless the request carries the volunteer session of this event.
const volunteerSessionRequired = (eventId: string) =>
  new HttpResponse(
    JSON.stringify({
      title: 'Volunteer session required',
      status: 401,
      detail: 'Enter the cash register with the volunteer access code.',
      instance: showTheCashRegisterPath(eventId),
    }),
    { status: 401, headers: { 'Content-Type': 'application/problem+json', 'WWW-Authenticate': 'Bearer' } },
  )

export function cashRegisterShown(eventId: string = VILLAGE_FAIR_ID, view: CashRegisterView = villageFairCashRegister) {
  return http.get(showTheCashRegisterPath(eventId), ({ request }) =>
    request.headers.get('Authorization') === `Bearer ${VOLUNTEER_TOKEN}`
      ? HttpResponse.json(view)
      : volunteerSessionRequired(eventId),
  )
}

// A kept token the back no longer accepts: expired, tampered with, or of another event.
export function cashRegisterSessionRefused(eventId: string = VILLAGE_FAIR_ID) {
  return http.get(showTheCashRegisterPath(eventId), () => volunteerSessionRequired(eventId))
}

export function cashRegisterNotFound(eventId: string = VILLAGE_FAIR_ID) {
  return http.get(showTheCashRegisterPath(eventId), () =>
    problem(404, 'Event not found', `No event has the id ${eventId}.`, showTheCashRegisterPath(eventId), {
      errors: ['EVENT_NOT_FOUND'],
    }),
  )
}

export function cashRegisterLoadFailsOnce(answer: 'serverError' | 'networkError', eventId: string = VILLAGE_FAIR_ID) {
  return http.get(
    showTheCashRegisterPath(eventId),
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 503 }) : HttpResponse.error()),
    { once: true },
  )
}

export function cashRegisterPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.get(showTheCashRegisterPath(eventId), () => delay('infinite'))
}
