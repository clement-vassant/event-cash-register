import { delay, http, HttpResponse, type HttpResponseResolver, type PathParams } from 'msw'
import type * as schema from '../api/schema'

// Fakes of the organizer API, mirroring the back's API contract tests.
// eventPreparationUnauthorized, eventUnauthorizedOnce and menuWriteUnauthorized stand for a token the back no
// longer accepts (expired).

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
export function storeSessionToken(token: string = SESSION_TOKEN) {
  sessionStorage.setItem('organizerSession', JSON.stringify({ token }))
}

export function storedSessionToken(): string | undefined {
  const stored = sessionStorage.getItem('organizerSession')
  return stored === null ? undefined : (JSON.parse(stored) as { token: string }).token
}

// Like the back: an organizer route answers 401 unless the request carries the session token.
function withSessionToken<Params extends PathParams>(
  resolver: HttpResponseResolver<Params>,
): HttpResponseResolver<Params> {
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

// The entry point by default; the list's prepareAnEvent link when the form was opened from "Mes événements".
export function eventPrepared(id: string, at: string = '/api/events') {
  return http.post(
    at,
    withSessionToken(() =>
      HttpResponse.json(
        { id, _links: { self: { href: eventSelfHref(id), method: 'GET' } } },
        { status: 201, headers: { Location: `/api/events/${id}` } },
      ),
    ),
  )
}

// As DomainExceptionHandler answers a broken business rule: one refusal gives its own title and detail,
// several refusals of the same form share a generic one, and every code goes in `errors`.
const REJECTION_DETAILS: Record<string, string> = {
  EMPTY_EVENT_NAME: 'The name of the event cannot be empty.',
  EVENT_NAME_TOO_LONG: 'The name of the event cannot be longer than 80 characters.',
  NEGATIVE_CASH_FLOAT: 'The cash float cannot be negative.',
  INVALID_VOLUNTEER_ACCESS_CODE: 'The volunteer access code must have 4 to 6 digits.',
  EMPTY_MENU_ITEM_NAME: 'The name of a menu item cannot be empty.',
  MENU_ITEM_NAME_TOO_LONG: 'The name of a menu item cannot be longer than 40 characters.',
  INVALID_PRICE: 'The price of a menu item must be above zero.',
}

function titleOf(code: string): string {
  const words = code.toLowerCase().replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function rejection(errors: string[]): [title: string, detail: string] {
  return errors.length === 1
    ? [titleOf(errors[0]), REJECTION_DETAILS[errors[0]] ?? '']
    : ['Request rejected', 'Every listed error must be fixed.']
}

export function eventPreparationRefused(errors: string[]) {
  return http.post(
    '/api/events',
    withSessionToken(() =>
      problem(400, ...rejection(errors), '/api/events', {
        errors,
      }),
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

export type EventStatus = schema.EventResponse['status']

export type Category = schema.MenuItemBody['category']

export type Link = schema.Link

// What the fake event holds: the API adds the `_links` when it answers (see withLinks).
export type MenuItemView = Omit<schema.MenuItemResponse, '_links'>

// The stand setups the event offers to copy, as the back lists them while its menu is empty (see withLinks).
export type StandSetupToCopy = Omit<schema.StandSetupToCopyResponse, '_links'>

export type EventView = Omit<schema.EventResponse, '_links' | 'menu' | 'cashRegisterPath' | 'standSetupsToCopy'> & {
  menu: MenuItemView[]
  standSetupsToCopy?: StandSetupToCopy[]
}

// Hrefs the front cannot build itself: only following the links received reaches them.
export const eventSelfHref = (eventId: string) => `/api/v9/fake/events/${eventId}`
export const addAMenuItemHref = (eventId: string) => `${eventSelfHref(eventId)}/menu-entries`
export const removeAMenuItemHref = (eventId: string, itemId: string) => `${addAMenuItemHref(eventId)}/${itemId}`
export const reviseAMenuItemHref = (eventId: string, itemId: string) =>
  `${removeAMenuItemHref(eventId, itemId)}/revision`

export const setTheCupDepositHref = (eventId: string) => `${eventSelfHref(eventId)}/deposit-per-cup`
// One address for both links, as the back gives them: only their method tells starting from stopping.
export const cupLendingHref = (eventId: string) => `${eventSelfHref(eventId)}/cup-lending`
export const openTheStandHref = (eventId: string) => `${eventSelfHref(eventId)}/stand-opening`
export const setThePaymentTerminalHref = (eventId: string) => `${eventSelfHref(eventId)}/card-acceptance`
export const closeTheStandHref = (eventId: string) => `${eventSelfHref(eventId)}/closing`
export const showTheEventReportHref = (eventId: string) => `${eventSelfHref(eventId)}/report`
export const copyAStandSetupHref = (eventId: string, copiedFromId: string) =>
  `${eventSelfHref(eventId)}/stand-setup/copied-from/${copiedFromId}`
export const listTheSalesHref = (eventId: string) => `${eventSelfHref(eventId)}/sales`

// The time the back's clock reads when the stand closes, built from local time so that every time zone reads 23:10.
export const STAND_CLOSED_AT = new Date(2027, 5, 13, 23, 10).toISOString()

// The path of the volunteer cash register, as the view of an open event carries it.
export const cashRegisterPath = (eventId: string) => `/caisse/${eventId}`

const ANY_ADD_A_MENU_ITEM = addAMenuItemHref(':eventId')
const ANY_REVISE_A_MENU_ITEM = reviseAMenuItemHref(':eventId', ':itemId')
const ANY_REMOVE_A_MENU_ITEM = removeAMenuItemHref(':eventId', ':itemId')

export type EventRelation =
  | Exclude<keyof schema.EventLinks, 'self'>
  | keyof schema.MenuItemLinks
  | keyof schema.StandSetupToCopyLinks

// `unavailable` lists the actions the API does not offer: their links are left out, as the back does.
// `cashRegisterPathAs` replaces the path of the volunteer cash register of an open event, for paths the front cannot guess.
export type LinkOptions = { unavailable?: EventRelation[]; cashRegisterPathAs?: string }

// An open event offers to close its stand, to show its report and to list its sales, and carries the path of its
// volunteer cash register; a closed event offers only its report and its sales, keeps the time its stand closed at
// and shares no cash register;
// an event in preparation offers to open its stand only once its menu holds an item, to start lending cups while
// its stand lends none, and to stop lending them or to set their cup deposit while it does. Only an event in
// preparation whose menu is empty lists the stand setups it can copy, each with its own link to copy it.
export function withLinks(
  event: EventView,
  { unavailable = [], cashRegisterPathAs }: LinkOptions = {},
): schema.EventResponse {
  const offered = (relation: EventRelation, link: Link) => (unavailable.includes(relation) ? {} : { [relation]: link })
  const report = () => ({
    ...offered('showTheEventReport', { href: showTheEventReportHref(event.id), method: 'GET' }),
    ...offered('listTheSales', { href: listTheSalesHref(event.id), method: 'GET' }),
  })
  if (event.status === 'OPEN') {
    return {
      ...event,
      menu: event.menu.map((item) => ({ ...item, _links: {} })),
      standSetupsToCopy: [],
      cashRegisterPath: cashRegisterPathAs ?? cashRegisterPath(event.id),
      _links: {
        self: { href: eventSelfHref(event.id), method: 'GET' },
        ...offered('closeTheStand', { href: closeTheStandHref(event.id), method: 'POST' }),
        ...report(),
      },
    }
  }
  if (event.status === 'CLOSED') {
    return {
      ...event,
      menu: event.menu.map((item) => ({ ...item, _links: {} })),
      standSetupsToCopy: [],
      _links: { self: { href: eventSelfHref(event.id), method: 'GET' }, ...report() },
    }
  }
  return {
    ...event,
    menu: event.menu.map((item) => ({
      ...item,
      _links: {
        ...offered('reviseAMenuItem', { href: reviseAMenuItemHref(event.id, item.id), method: 'PUT' }),
        ...offered('removeAMenuItem', { href: removeAMenuItemHref(event.id, item.id), method: 'DELETE' }),
      },
    })),
    standSetupsToCopy:
      event.menu.length > 0
        ? []
        : (event.standSetupsToCopy ?? []).map((setup) => ({
            ...setup,
            _links: offered('copyAStandSetup', { href: copyAStandSetupHref(event.id, setup.eventId), method: 'POST' }),
          })),
    _links: {
      self: { href: eventSelfHref(event.id), method: 'GET' },
      ...offered('addAMenuItem', { href: addAMenuItemHref(event.id), method: 'POST' }),
      ...(event.lendsCups
        ? {
            ...offered('stopLendingCups', { href: cupLendingHref(event.id), method: 'DELETE' }),
            ...offered('setTheCupDeposit', { href: setTheCupDepositHref(event.id), method: 'PUT' }),
          }
        : offered('startLendingCups', { href: cupLendingHref(event.id), method: 'PUT' })),
      ...offered('setThePaymentTerminal', { href: setThePaymentTerminalHref(event.id), method: 'PUT' }),
      ...(event.menu.length > 0 ? offered('openTheStand', { href: openTheStandHref(event.id), method: 'POST' }) : {}),
    },
  }
}

export const villageFair: EventView = {
  id: '6f1d0c2e-9b7a-4c55-8e2f-3a1b2c4d5e6f',
  name: 'Village fair',
  date: '2027-06-14',
  cashFloatCents: 15000,
  volunteerAccessCode: '4821',
  status: 'IN_PREPARATION',
  cupDepositCents: 0,
  lendsCups: false,
  paymentTerminal: 'AVAILABLE',
  menu: [],
}

// The event answers at its entry point (the address of the screen) and at its self link.
const eventReadPaths = (id: string) => [`/api/events/${id}`, eventSelfHref(id)]

export function eventFound(event: EventView, links: LinkOptions = {}) {
  return eventReadPaths(event.id).map((path) =>
    http.get(
      path,
      withSessionToken(() => HttpResponse.json(withLinks(event, links))),
    ),
  )
}

export function eventNotFound(id: string) {
  return eventReadPaths(id).map((path) =>
    http.get(
      path,
      withSessionToken(() => problem(404, 'Event not found', `No event has the id ${id}.`, path, { errors: ['EVENT_NOT_FOUND'] })),
    ),
  )
}

export function eventUnauthorizedOnce(id: string) {
  return http.get(`/api/events/${id}`, () => sessionRequired(`/api/events/${id}`), { once: true })
}

export function eventLoadFailsOnce(id: string) {
  return eventReadPaths(id).map((path) =>
    http.get(path, () => new HttpResponse(null, { status: 503 }), { once: true }),
  )
}

export function eventLoadPending(id: string) {
  return http.get(`/api/events/${id}`, () => delay('infinite'))
}

export const LEMONADE_ID = '3c9a1f52-7d4e-4b8a-9f61-2e5d7c8b4a10'
export const COLA_ID = '8e2b6d14-5a3f-4c7e-b9d2-6f1a3e5c7b20'
export const PANCAKE_ID = 'b4d8e2a6-1c5f-4a9b-8e3d-7a2c6f1b5d30'
export const COFFEE_ID = 'f1a5c9e3-6b2d-4f8a-a7c1-3d9e5b2f8c40'

export function menuItem(overrides: Partial<MenuItemView> = {}): MenuItemView {
  return {
    id: LEMONADE_ID,
    name: 'Lemonade 25 cl',
    category: 'DRINK',
    priceCents: 200,
    ...overrides,
  }
}

export type MenuErrorCode =
  | 'EMPTY_MENU_ITEM_NAME'
  | 'MENU_ITEM_NAME_TOO_LONG'
  | 'INVALID_PRICE'
  | 'EVENT_NOT_FOUND'
  | 'MENU_ITEM_NOT_FOUND'
  | 'MENU_ITEM_NAME_ALREADY_TAKEN'
  | 'EVENT_CHANGED_MEANWHILE'

type MenuItemBody = { name: string; category: Category; priceCents: number }

// The cup deposit a stand starts at when it starts lending cups: the back decides it, the screen sends no amount.
const STARTING_CUP_DEPOSIT_CENTS = 100

// Stateful fake of the event and its menu: each write changes what the next GET returns, as the back does.
// It validates nothing: each refusal comes from a dedicated handler, registered after it with server.use.
// `storesNameAs` stands for the back's normalization of the name (trimmed, inner spaces collapsed).
// `closesAt` is the time the back's clock reads when the stand closes.
// `copiesFrom` are the other events of the association: the event offers to copy their stand setup, and copies it.
export function eventWithMenu(
  event: EventView,
  {
    storesNameAs = (typed: string) => typed,
    unavailable = [],
    closesAt = STAND_CLOSED_AT,
    copiesFrom = [],
  }: { storesNameAs?: (typed: string) => string; closesAt?: string; copiesFrom?: EventView[] } & LinkOptions = {},
) {
  let current: EventView = structuredClone(event)
  if (copiesFrom.length > 0) current = { ...current, standSetupsToCopy: copiesFrom.map(standSetupToCopyOf) }
  let generated = 0
  const nextId = () => `00000000-0000-4000-8000-${String(++generated).padStart(12, '0')}`
  const itemNotFound = (request: Request) => menuRefusal(404, ['MENU_ITEM_NOT_FOUND'], request)
  return [
    ...eventReadPaths(event.id).map((path) =>
      http.get(
        path,
        withSessionToken(() => HttpResponse.json(withLinks(current, { unavailable }))),
      ),
    ),
    http.post(
      addAMenuItemHref(event.id),
      withSessionToken(async ({ request }) => {
        const body = (await request.json()) as MenuItemBody
        const id = nextId()
        current = {
          ...current,
          menu: [...current.menu, { id, ...body, name: storesNameAs(body.name) }],
        }
        return HttpResponse.json({ id }, { status: 201, headers: { Location: removeAMenuItemHref(event.id, id) } })
      }),
    ),
    http.put(
      reviseAMenuItemHref(event.id, ':itemId'),
      withSessionToken<{ itemId: string }>(async ({ params, request }) => {
        const body = (await request.json()) as MenuItemBody
        if (!current.menu.some((item) => item.id === params.itemId)) return itemNotFound(request)
        current = {
          ...current,
          menu: current.menu.map((item) =>
            item.id === params.itemId ? { ...item, ...body, name: storesNameAs(body.name) } : item,
          ),
        }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.delete(
      removeAMenuItemHref(event.id, ':itemId'),
      withSessionToken<{ itemId: string }>(({ params, request }) => {
        if (!current.menu.some((item) => item.id === params.itemId)) return itemNotFound(request)
        current = { ...current, menu: current.menu.filter((item) => item.id !== params.itemId) }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.put(
      setTheCupDepositHref(event.id),
      withSessionToken(async ({ request }) => {
        const { cupDepositCents } = (await request.json()) as { cupDepositCents: number }
        current = { ...current, cupDepositCents }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.put(
      cupLendingHref(event.id),
      withSessionToken(() => {
        if (!current.lendsCups) current = { ...current, lendsCups: true, cupDepositCents: STARTING_CUP_DEPOSIT_CENTS }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.delete(
      cupLendingHref(event.id),
      withSessionToken(() => {
        current = { ...current, lendsCups: false, cupDepositCents: 0 }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.put(
      setThePaymentTerminalHref(event.id),
      withSessionToken(async ({ request }) => {
        const { paymentTerminal } = (await request.json()) as schema.PaymentTerminalBody
        current = { ...current, paymentTerminal }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.post(
      openTheStandHref(event.id),
      withSessionToken(() => {
        current = { ...current, status: 'OPEN' }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.post(
      closeTheStandHref(event.id),
      withSessionToken(() => {
        current = { ...current, status: 'CLOSED', closedAt: closesAt }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
    http.post(
      copyAStandSetupHref(event.id, ':copiedFromId'),
      withSessionToken<{ copiedFromId: string }>(({ params, request }) => {
        const source = copiesFrom.find((other) => other.id === params.copiedFromId)
        if (source === undefined) return standSetupCopyRefusal('EVENT_NOT_FOUND', request)
        current = {
          ...current,
          menu: source.menu.map((item) => ({ ...item, id: nextId() })),
          lendsCups: source.lendsCups,
          cupDepositCents: source.cupDepositCents,
          paymentTerminal: source.paymentTerminal,
        }
        return new HttpResponse(null, { status: 204 })
      }),
    ),
  ]
}

// As DomainExceptionHandler answers a refusal on the menu.
function menuRefusal(status: number, errors: string[], request: Request) {
  const instance = new URL(request.url).pathname
  const [, , , , , eventId, , itemId] = instance.split('/')
  const problems: Record<string, [title: string, detail: string]> = {
    MENU_ITEM_NAME_ALREADY_TAKEN: ['Menu item name already taken', 'Another item of the menu already has this name.'],
    EVENT_CHANGED_MEANWHILE: [
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_FOUND: ['Event not found', `No event has the id ${eventId}.`],
    MENU_ITEM_NOT_FOUND: ['Menu item not found', `The menu has no item with the id ${itemId}.`],
    EVENT_NOT_IN_PREPARATION: ['Event not in preparation', 'The event is no longer in preparation.'],
  }
  const [title, detail] = problems[errors[0]] ?? rejection(errors)
  return problem(status, title, detail, instance, { errors })
}

export function menuItemAddRefused(status: 400 | 404 | 409, errors: string[]) {
  return http.post(
    ANY_ADD_A_MENU_ITEM,
    withSessionToken(({ request }) => menuRefusal(status, errors, request)),
    { once: true },
  )
}

export function menuItemRevisionRefused(itemId: string, status: 400 | 404 | 409, errors: string[]) {
  return http.put(
    reviseAMenuItemHref(':eventId', itemId),
    withSessionToken(({ request }) => menuRefusal(status, errors, request)),
    { once: true },
  )
}

export function menuItemRemovalRefused(itemId: string, status: 404 | 409, errors: string[]) {
  return http.delete(
    removeAMenuItemHref(':eventId', itemId),
    withSessionToken(({ request }) => menuRefusal(status, errors, request)),
    { once: true },
  )
}

export function menuWriteUnauthorized() {
  const unauthorized = ({ request }: { request: Request }) => sessionRequired(new URL(request.url).pathname)
  return [
    http.post(ANY_ADD_A_MENU_ITEM, unauthorized),
    http.put(ANY_REVISE_A_MENU_ITEM, unauthorized),
    http.delete(ANY_REMOVE_A_MENU_ITEM, unauthorized),
  ]
}

export function menuWriteServerError() {
  const serverError = () => new HttpResponse(null, { status: 500 })
  return [
    http.post(ANY_ADD_A_MENU_ITEM, serverError),
    http.put(ANY_REVISE_A_MENU_ITEM, serverError),
    http.delete(ANY_REMOVE_A_MENU_ITEM, serverError),
  ]
}

export function menuWriteNetworkError() {
  const networkError = () => HttpResponse.error()
  return [
    http.post(ANY_ADD_A_MENU_ITEM, networkError),
    http.put(ANY_REVISE_A_MENU_ITEM, networkError),
    http.delete(ANY_REMOVE_A_MENU_ITEM, networkError),
  ]
}

export function menuWritePending() {
  const pending = () => delay('infinite')
  return [http.post(ANY_ADD_A_MENU_ITEM, pending), http.put(ANY_REVISE_A_MENU_ITEM, pending), http.delete(ANY_REMOVE_A_MENU_ITEM, pending)]
}

export type CupDepositErrorCode =
  | 'INVALID_CUP_DEPOSIT'
  | 'EVENT_LENDS_NO_CUPS'
  | 'EVENT_NOT_FOUND'
  | 'EVENT_CHANGED_MEANWHILE'
  | 'EVENT_NOT_IN_PREPARATION'

const ANY_SET_THE_CUP_DEPOSIT = setTheCupDepositHref(':eventId')

// As CupDepositController answers: one code, in `errors`.
export function cupDepositRefused(status: 400 | 404 | 409, code: CupDepositErrorCode) {
  const problems: Record<CupDepositErrorCode, [title: string, detail: string]> = {
    INVALID_CUP_DEPOSIT: ['Invalid cup deposit', 'The cup deposit must be above 0.'],
    EVENT_LENDS_NO_CUPS: ['Event lends no cups', 'The event lends no cups.'],
    EVENT_NOT_FOUND: ['Event not found', 'No event has this id.'],
    EVENT_CHANGED_MEANWHILE: [
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_IN_PREPARATION: ['Event not in preparation', 'The event is no longer in preparation.'],
  }
  const [title, detail] = problems[code]
  return http.put(
    ANY_SET_THE_CUP_DEPOSIT,
    withSessionToken(({ request }) => problem(status, title, detail, new URL(request.url).pathname, { errors: [code] })),
    { once: true },
  )
}

export function cupDepositWriteUnauthorized() {
  return http.put(ANY_SET_THE_CUP_DEPOSIT, ({ request }) => sessionRequired(new URL(request.url).pathname))
}

export function cupDepositWriteServerError() {
  return http.put(ANY_SET_THE_CUP_DEPOSIT, () => new HttpResponse(null, { status: 500 }))
}

export function cupDepositWriteNetworkError() {
  return http.put(ANY_SET_THE_CUP_DEPOSIT, () => HttpResponse.error())
}

export function cupDepositWritePending() {
  return http.put(ANY_SET_THE_CUP_DEPOSIT, () => delay('infinite'))
}

export type CupLendingErrorCode = 'EVENT_NOT_IN_PREPARATION' | 'EVENT_CHANGED_MEANWHILE' | 'EVENT_NOT_FOUND'

// Starting and stopping share their address: each fake below answers both, whatever the method.
const ANY_CUP_LENDING = cupLendingHref(':eventId')

// As CupLendingIntegrationTest expects the refusals of starting and of stopping: one code, in `errors`.
export function cupLendingRefused(code: CupLendingErrorCode) {
  const problems: Record<CupLendingErrorCode, (eventId: string) => [status: number, title: string, detail: string]> = {
    EVENT_NOT_IN_PREPARATION: () => [409, 'Event not in preparation', 'The event is no longer in preparation.'],
    EVENT_CHANGED_MEANWHILE: () => [
      409,
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_FOUND: (eventId) => [404, 'Event not found', `No event has the id ${eventId}.`],
  }
  return http.all(
    ANY_CUP_LENDING,
    withSessionToken<{ eventId: string }>(({ params, request }) => {
      const [status, title, detail] = problems[code](params.eventId)
      return problem(status, title, detail, new URL(request.url).pathname, { errors: [code] })
    }),
    { once: true },
  )
}

export function cupLendingWriteUnauthorized() {
  return http.all(ANY_CUP_LENDING, ({ request }) => sessionRequired(new URL(request.url).pathname))
}

export function cupLendingWriteServerError() {
  return http.all(ANY_CUP_LENDING, () => new HttpResponse(null, { status: 500 }))
}

export function cupLendingWriteNetworkError() {
  return http.all(ANY_CUP_LENDING, () => HttpResponse.error())
}

export function cupLendingWritePending() {
  return http.all(ANY_CUP_LENDING, () => delay('infinite'))
}

// Accepted, late enough for the organizer to move on to something else meanwhile.
export function cupLendingWriteSlow() {
  return http.all(ANY_CUP_LENDING, async () => {
    await delay(300)
    return new HttpResponse(null, { status: 204 })
  })
}

export type PaymentTerminal = schema.EventResponse['paymentTerminal']

export type PaymentTerminalErrorCode = 'EVENT_NOT_IN_PREPARATION' | 'EVENT_CHANGED_MEANWHILE' | 'EVENT_NOT_FOUND'

const ANY_SET_THE_PAYMENT_TERMINAL = setThePaymentTerminalHref(':eventId')

// As the back answers a refused change of the payment terminal: one code, in `errors`.
export function paymentTerminalRefused(code: PaymentTerminalErrorCode) {
  const problems: Record<PaymentTerminalErrorCode, [status: number, title: string, detail: string]> = {
    EVENT_NOT_IN_PREPARATION: [409, 'Event not in preparation', 'The event is no longer in preparation.'],
    EVENT_CHANGED_MEANWHILE: [
      409,
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_FOUND: [404, 'Event not found', 'No event has this id.'],
  }
  const [status, title, detail] = problems[code]
  return http.put(
    ANY_SET_THE_PAYMENT_TERMINAL,
    withSessionToken(({ request }) => problem(status, title, detail, new URL(request.url).pathname, { errors: [code] })),
    { once: true },
  )
}

export function paymentTerminalWriteUnauthorized() {
  return http.put(ANY_SET_THE_PAYMENT_TERMINAL, ({ request }) => sessionRequired(new URL(request.url).pathname))
}

export function paymentTerminalWriteServerError() {
  return http.put(ANY_SET_THE_PAYMENT_TERMINAL, () => new HttpResponse(null, { status: 500 }))
}

export function paymentTerminalWriteNetworkError() {
  return http.put(ANY_SET_THE_PAYMENT_TERMINAL, () => HttpResponse.error())
}

export function paymentTerminalWritePending() {
  return http.put(ANY_SET_THE_PAYMENT_TERMINAL, () => delay('infinite'))
}

export type StandOpeningErrorCode =
  | 'EVENT_NOT_IN_PREPARATION'
  | 'EMPTY_MENU'
  | 'EVENT_CHANGED_MEANWHILE'
  | 'EVENT_NOT_FOUND'

const ANY_OPEN_THE_STAND = openTheStandHref(':eventId')

// As StandOpeningIntegrationTest expects the refusals of the opening: one code, in `errors`.
export function standOpeningRefused(code: StandOpeningErrorCode) {
  const problems: Record<StandOpeningErrorCode, [status: number, title: string, detail: string]> = {
    EVENT_NOT_IN_PREPARATION: [409, 'Event not in preparation', 'The event is no longer in preparation.'],
    EMPTY_MENU: [409, 'Empty menu', 'The stand cannot open with an empty menu.'],
    EVENT_CHANGED_MEANWHILE: [
      409,
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_FOUND: [404, 'Event not found', 'No event has this id.'],
  }
  const [status, title, detail] = problems[code]
  return http.post(
    ANY_OPEN_THE_STAND,
    withSessionToken(({ request }) => problem(status, title, detail, new URL(request.url).pathname, { errors: [code] })),
    { once: true },
  )
}

export function standOpeningUnauthorizedOnce() {
  return http.post(ANY_OPEN_THE_STAND, ({ request }) => sessionRequired(new URL(request.url).pathname), {
    once: true,
  })
}

export function standOpeningServerError() {
  return http.post(ANY_OPEN_THE_STAND, () => new HttpResponse(null, { status: 500 }))
}

export function standOpeningNetworkError() {
  return http.post(ANY_OPEN_THE_STAND, () => HttpResponse.error())
}

export function standOpeningPending() {
  return http.post(ANY_OPEN_THE_STAND, () => delay('infinite'))
}

// "Mes événements": the summary of each event, as ListMyEvents answers it, in the order the API sorted it.
export type EventSummary = Pick<EventView, 'id' | 'name' | 'date' | 'status'>

export const summaryOf = ({ id, name, date, status }: EventView): EventSummary => ({ id, name, date, status })

export const MY_EVENTS_RESOURCE = '/api/events'

// The back's link to prepare an event, which the list offers to the organizer.
export const PREPARE_AN_EVENT_HREF = '/api/v9/fake/event-preparations'

export type EventListOptions = { offersToPrepareAnEvent?: boolean }

function eventList(events: EventSummary[], { offersToPrepareAnEvent = true }: EventListOptions) {
  return {
    events: events.map((event) => ({
      ...event,
      _links: { self: { href: eventSelfHref(event.id), method: 'GET' } },
    })),
    _links: {
      self: { href: MY_EVENTS_RESOURCE, method: 'GET' },
      ...(offersToPrepareAnEvent ? { prepareAnEvent: { href: PREPARE_AN_EVENT_HREF, method: 'POST' } } : {}),
    },
  }
}

export function eventsListed(events: EventSummary[], options: EventListOptions = {}) {
  return http.get(
    MY_EVENTS_RESOURCE,
    withSessionToken(() => HttpResponse.json(eventList(events, options))),
  )
}

export function eventsListFailsOnce(answer: 'serverError' | 'networkError') {
  return http.get(
    MY_EVENTS_RESOURCE,
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error()),
    { once: true },
  )
}

export function eventsListUnauthorizedOnce() {
  return http.get(MY_EVENTS_RESOURCE, () => sessionRequired(MY_EVENTS_RESOURCE), { once: true })
}

export function eventsListPending() {
  return http.get(MY_EVENTS_RESOURCE, () => delay('infinite'))
}

const summary = (id: string, name: string, date: string): EventSummary => ({ id, name, date, status: 'IN_PREPARATION' })

// Listed in an order the front could not compute itself, neither by date nor by name: it must keep the API's.
export const christmasMarket = summary('1a2b3c4d-0001-4a5b-8c9d-0e1f2a3b4c5d', 'Christmas market', '2026-12-04')
export const fleaMarket = summary('1a2b3c4d-0002-4a5b-8c9d-0e1f2a3b4c5d', 'Flea market', '2027-02-02')
export const bingoNight = summary('1a2b3c4d-0003-4a5b-8c9d-0e1f2a3b4c5d', 'Bingo night', '2027-02-02')
export const villageFairSummary = summaryOf(villageFair)
export const summerFete = summary('1a2b3c4d-0005-4a5b-8c9d-0e1f2a3b4c5d', 'Summer fete', '2026-06-20')

// The village fair while its stand serves « Lemonade 25 cl » then « Crêpe », with a cash float of 50,00 €.
export const villageFairOpen: EventView = {
  ...villageFair,
  cashFloatCents: 5000,
  cupDepositCents: 100,
  lendsCups: true,
  status: 'OPEN',
  menu: [
    menuItem({ id: LEMONADE_ID, name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 }),
    menuItem({ id: PANCAKE_ID, name: 'Crêpe', category: 'FOOD', priceCents: 250 }),
  ],
}

export const villageFairClosed: EventView = { ...villageFairOpen, status: 'CLOSED', closedAt: STAND_CLOSED_AT }

export type StandClosingErrorCode = 'STAND_CLOSED' | 'EVENT_NOT_OPEN' | 'EVENT_CHANGED_MEANWHILE' | 'EVENT_NOT_FOUND'

const ANY_CLOSE_THE_STAND = closeTheStandHref(':eventId')

// As StandClosingIntegrationTest expects the refusals of the closing: one code, in `errors`.
export function standClosingRefused(code: StandClosingErrorCode) {
  const problems: Record<StandClosingErrorCode, (eventId: string) => [status: number, title: string, detail: string]> = {
    STAND_CLOSED: () => [409, 'Stand closed', 'The stand of the event is closed.'],
    EVENT_NOT_OPEN: () => [409, 'Event not open', 'The stand of the event is not open.'],
    EVENT_CHANGED_MEANWHILE: () => [
      409,
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_FOUND: (eventId) => [404, 'Event not found', `No event has the id ${eventId}.`],
  }
  return http.post(
    ANY_CLOSE_THE_STAND,
    withSessionToken<{ eventId: string }>(({ params, request }) => {
      const [status, title, detail] = problems[code](params.eventId)
      return problem(status, title, detail, new URL(request.url).pathname, { errors: [code] })
    }),
    { once: true },
  )
}

export function standClosingUnauthorizedOnce() {
  return http.post(ANY_CLOSE_THE_STAND, ({ request }) => sessionRequired(new URL(request.url).pathname), {
    once: true,
  })
}

export function standClosingFailsOnce(answer: 'serverError' | 'networkError') {
  return http.post(
    ANY_CLOSE_THE_STAND,
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error()),
    { once: true },
  )
}

export function standClosingPending() {
  return http.post(ANY_CLOSE_THE_STAND, () => delay('infinite'))
}

// What the report holds: the API adds its self link when it answers.
export type EventReport = Omit<schema.EventReportResponse, '_links'>

const ANY_SHOW_THE_EVENT_REPORT = showTheEventReportHref(':eventId')

// As EventReportIntegrationTest expects the report, amounts in cents, computed by the back.
export function eventReportFound(report: EventReport) {
  return http.get(
    ANY_SHOW_THE_EVENT_REPORT,
    withSessionToken(({ request }) => {
      const self = new URL(request.url).pathname
      const body: schema.EventReportResponse = { ...report, _links: { self: { href: self, method: 'GET' } } }
      return HttpResponse.json(body)
    }),
  )
}

// The stand was not open when the report was asked for: an event in preparation offers no link to it.
export function eventReportRefused(code: 'EVENT_NOT_OPEN' | 'EVENT_NOT_FOUND') {
  return http.get(
    ANY_SHOW_THE_EVENT_REPORT,
    withSessionToken<{ eventId: string }>(({ params, request }) =>
      code === 'EVENT_NOT_OPEN'
        ? problem(409, 'Event not open', 'The stand of the event is not open.', new URL(request.url).pathname, {
            errors: [code],
          })
        : problem(404, 'Event not found', `No event has the id ${params.eventId}.`, new URL(request.url).pathname, {
            errors: [code],
          }),
    ),
    { once: true },
  )
}

export function eventReportUnauthorizedOnce() {
  return http.get(ANY_SHOW_THE_EVENT_REPORT, ({ request }) => sessionRequired(new URL(request.url).pathname), {
    once: true,
  })
}

export function eventReportFailsOnce(answer: 'serverError' | 'networkError') {
  return http.get(
    ANY_SHOW_THE_EVENT_REPORT,
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error()),
    { once: true },
  )
}

export function eventReportPending() {
  return http.get(ANY_SHOW_THE_EVENT_REPORT, () => delay('infinite'))
}

// The entry the back lists for an event whose stand setup can be copied.
export function standSetupToCopyOf(source: EventView): StandSetupToCopy {
  return {
    eventId: source.id,
    name: source.name,
    date: source.date,
    menuItemCount: source.menu.length,
    cupDepositCents: source.cupDepositCents,
    lendsCups: source.lendsCups,
    paymentTerminal: source.paymentTerminal,
  }
}

// Last year's Christmas market: « Hot apple juice », no cups lent, card payments accepted.
export const christmasMarketStand: EventView = {
  id: '2b3c4d5e-0001-4b6c-9d0e-1f2a3b4c5d6e',
  name: 'Christmas market',
  date: '2026-12-19',
  cashFloatCents: 10000,
  volunteerAccessCode: '1225',
  status: 'CLOSED',
  closedAt: STAND_CLOSED_AT,
  cupDepositCents: 0,
  lendsCups: false,
  paymentTerminal: 'AVAILABLE',
  menu: [
    menuItem({
      id: COFFEE_ID,
      name: 'Hot apple juice',
      category: 'DRINK',
      priceCents: 150,
    }),
  ],
}

// Last year's school fair: « Lemonade 25 cl » then « Crêpe », a cup deposit of 2,00 €, no card payments.
export const schoolFair2026: EventView = {
  id: '2b3c4d5e-0002-4b6c-9d0e-1f2a3b4c5d6e',
  name: 'School fair 2026',
  date: '2026-06-13',
  cashFloatCents: 8000,
  volunteerAccessCode: '0613',
  status: 'CLOSED',
  closedAt: STAND_CLOSED_AT,
  cupDepositCents: 200,
  lendsCups: true,
  paymentTerminal: 'NONE',
  menu: [
    menuItem({
      id: LEMONADE_ID,
      name: 'Lemonade 25 cl',
      category: 'DRINK',
      priceCents: 200,
    }),
    menuItem({
      id: PANCAKE_ID,
      name: 'Crêpe',
      category: 'FOOD',
      priceCents: 250,
    }),
  ],
}

export type StandSetupCopyErrorCode =
  | 'MENU_NOT_EMPTY'
  | 'NOTHING_TO_COPY'
  | 'EVENT_NOT_IN_PREPARATION'
  | 'EVENT_CHANGED_MEANWHILE'
  | 'EVENT_NOT_FOUND'

const ANY_COPY_A_STAND_SETUP = copyAStandSetupHref(':eventId', ':copiedFromId')

// As StandSetupIntegrationTest expects the refusals of the copy: one code, in `errors`.
function standSetupCopyRefusal(code: StandSetupCopyErrorCode, request: Request) {
  const problems: Record<StandSetupCopyErrorCode, [status: number, title: string, detail: string]> = {
    MENU_NOT_EMPTY: [409, 'Menu not empty', 'A stand setup is copied only into an empty menu.'],
    NOTHING_TO_COPY: [409, 'Nothing to copy', 'The event copied from has no item on its menu.'],
    EVENT_NOT_IN_PREPARATION: [409, 'Event not in preparation', 'The event is no longer in preparation.'],
    EVENT_CHANGED_MEANWHILE: [
      409,
      'Event changed meanwhile',
      'Another change of the event was saved after it was read: read it again, then retry.',
    ],
    EVENT_NOT_FOUND: [404, 'Event not found', 'No event has this id.'],
  }
  const [status, title, detail] = problems[code]
  return problem(status, title, detail, new URL(request.url).pathname, {
    errors: [code],
  })
}

export function standSetupCopyRefused(code: StandSetupCopyErrorCode) {
  return http.post(
    ANY_COPY_A_STAND_SETUP,
    withSessionToken(({ request }) => standSetupCopyRefusal(code, request)),
    { once: true },
  )
}

export function standSetupCopyUnauthorizedOnce() {
  return http.post(ANY_COPY_A_STAND_SETUP, ({ request }) => sessionRequired(new URL(request.url).pathname), {
    once: true,
  })
}

export function standSetupCopyFailsOnce(answer: 'serverError' | 'networkError') {
  return http.post(
    ANY_COPY_A_STAND_SETUP,
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error()),
    { once: true },
  )
}

export function standSetupCopyPending() {
  return http.post(ANY_COPY_A_STAND_SETUP, () => delay('infinite'))
}

export type ListedSale = schema.ListedSaleResponse

// Not an entry point: the front follows the cancelASaleAfterwards link of each listed sale.
export const cancelASaleAfterwardsHref = (eventId: string, saleId: string) =>
  `${listTheSalesHref(eventId)}/${saleId}/voiding`

let listedSales = 0

// A sale of « Fête du village » as ListTheSales answers it; give its times from local time, as STAND_CLOSED_AT, so
// that every time zone reads the same hours. A paid sale offers to cancel it, a cancelled one offers nothing.
export function listedSale({
  paidAt,
  paymentMethod = 'CASH',
  totalCents = 400,
  lines = [{ name: 'Lemonade 25 cl', quantity: 2 }],
  cups = 0,
  cancelledAt,
}: Partial<Omit<ListedSale, 'id' | '_links'>> & Pick<ListedSale, 'paidAt'>): ListedSale {
  const id = `5a1e0000-0000-4000-8000-${String(++listedSales).padStart(12, '0')}`
  const _links: ListedSale['_links'] =
    cancelledAt === undefined
      ? { cancelASaleAfterwards: { href: cancelASaleAfterwardsHref(villageFair.id, id), method: 'DELETE' } }
      : {}
  return { id, paidAt, paymentMethod, totalCents, lines, cups, ...(cancelledAt === undefined ? {} : { cancelledAt }), _links }
}

const ANY_LIST_THE_SALES = listTheSalesHref(':eventId')

// As SalesIntegrationTest expects the sales, the most recent first: the order is the back's, the fake keeps the given one.
export function salesListed(sales: ListedSale[]) {
  return salesListedFrom(() => sales)
}

function salesListedFrom(sales: () => ListedSale[]) {
  return http.get(
    ANY_LIST_THE_SALES,
    withSessionToken(({ request }) => {
      const body: schema.SalesResponse = {
        sales: sales(),
        _links: { self: { href: new URL(request.url).pathname, method: 'GET' } },
      }
      return HttpResponse.json(body)
    }),
  )
}

export type SaleCancellationErrorCode = 'SALE_ALREADY_CANCELLED' | 'SALE_NOT_FOUND'

// As SalesIntegrationTest expects the refusals of a cancellation afterwards: one code, in `errors`.
function saleCancellationRefusal(code: SaleCancellationErrorCode, instance: string) {
  return code === 'SALE_ALREADY_CANCELLED'
    ? problem(409, 'Sale already cancelled', 'This sale is already cancelled.', instance, { errors: [code] })
    : problem(404, 'Sale not found', 'This sale does not exist.', instance, { errors: [code] })
}

const ANY_CANCEL_A_SALE_AFTERWARDS = cancelASaleAfterwardsHref(':eventId', ':saleId')

// Lists the sales and cancels them as the back does: a cancelled sale stays listed, in its place, cancelled at the
// time the back's clock reads (`cancelsAt`), without its link; cancelling it again is refused.
export function salesCancelledAfterwards(sales: ListedSale[], { cancelsAt }: { cancelsAt: string }) {
  let listed = [...sales]
  const cancelledIds: string[] = []
  return {
    handlers: [
      salesListedFrom(() => listed),
      http.delete(
        ANY_CANCEL_A_SALE_AFTERWARDS,
        withSessionToken<{ eventId: string; saleId: string }>(({ params, request }) => {
          const instance = new URL(request.url).pathname
          const sale = listed.find((candidate) => candidate.id === params.saleId)
          if (sale === undefined) return saleCancellationRefusal('SALE_NOT_FOUND', instance)
          if (sale.cancelledAt !== undefined) return saleCancellationRefusal('SALE_ALREADY_CANCELLED', instance)
          cancelledIds.push(sale.id)
          listed = listed.map((candidate) =>
            candidate.id === sale.id ? { ...candidate, cancelledAt: cancelsAt, _links: {} } : candidate,
          )
          return new HttpResponse(null, { status: 204 })
        }),
      ),
    ],
    // The ids of the sales cancelled through the fake, in the order they were.
    cancelled: () => [...cancelledIds],
    // Another hand cancels the sale meanwhile (a volunteer, or the organizer from another list): the list on screen
    // still offers to cancel it.
    cancelledMeanwhile: (saleId: string, at: string) => {
      listed = listed.map((candidate) =>
        candidate.id === saleId ? { ...candidate, cancelledAt: at, _links: {} } : candidate,
      )
    },
  }
}

export function saleCancellationRefused(code: SaleCancellationErrorCode) {
  return http.delete(
    ANY_CANCEL_A_SALE_AFTERWARDS,
    withSessionToken(({ request }) => saleCancellationRefusal(code, new URL(request.url).pathname)),
    { once: true },
  )
}

export function saleCancellationFailsOnce(answer: 'serverError' | 'networkError') {
  return http.delete(
    ANY_CANCEL_A_SALE_AFTERWARDS,
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error()),
    { once: true },
  )
}

export function saleCancellationUnauthorizedOnce() {
  return http.delete(ANY_CANCEL_A_SALE_AFTERWARDS, ({ request }) => sessionRequired(new URL(request.url).pathname), {
    once: true,
  })
}

export function saleCancellationPending() {
  return http.delete(ANY_CANCEL_A_SALE_AFTERWARDS, () => delay('infinite'))
}

export function salesListRefused(code: 'EVENT_NOT_OPEN' | 'EVENT_NOT_FOUND') {
  return http.get(
    ANY_LIST_THE_SALES,
    withSessionToken<{ eventId: string }>(({ params, request }) =>
      code === 'EVENT_NOT_OPEN'
        ? problem(409, 'Event not open', 'The stand of the event is not open.', new URL(request.url).pathname, {
            errors: [code],
          })
        : problem(404, 'Event not found', `No event has the id ${params.eventId}.`, new URL(request.url).pathname, {
            errors: [code],
          }),
    ),
    { once: true },
  )
}

export function salesListFailsOnce(answer: 'serverError' | 'networkError') {
  return http.get(
    ANY_LIST_THE_SALES,
    () => (answer === 'serverError' ? new HttpResponse(null, { status: 500 }) : HttpResponse.error()),
    { once: true },
  )
}

export function salesListUnauthorizedOnce() {
  return http.get(ANY_LIST_THE_SALES, ({ request }) => sessionRequired(new URL(request.url).pathname), { once: true })
}

export function salesListPending() {
  return http.get(ANY_LIST_THE_SALES, () => delay('infinite'))
}
