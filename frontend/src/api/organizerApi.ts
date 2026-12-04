import { request } from './http'
import type { Link } from './links'

export type EventView = {
  id: string
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
  status: EventStatus
  cupDepositCents: number
  lendsCups: boolean
  menu: MenuItemView[]
  _links: { self: Link; addAMenuItem?: Link; setTheCupDeposit?: Link }
}

export type EventStatus = 'IN_PREPARATION'

export type Category = 'DRINK' | 'FOOD'

export type MenuItemView = {
  id: string
  name: string
  category: Category
  priceCents: number
  _links?: { reviseAMenuItem?: Link; removeAMenuItem?: Link }
}

export type MenuItemBody = {
  name: string
  category: Category
  priceCents: number
}

export type CupDepositBody = { cupDepositCents: number }

export type PrepareAnEventBody = {
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
}

export type PreparedEvent = { id: string; _links: { self: Link } }

export type EventSummaryView = {
  id: string
  name: string
  date: string
  status: EventStatus
  _links: { self: Link }
}

export type MyEvents = {
  events: EventSummaryView[]
  _links: { self: Link; prepareAnEvent?: Link }
}

export const organizerApi = {
  // The organizer's way in: every other resource is reached from the links of this list.
  listMyEvents: () => request('GET', '/api/events'),
  // A wrong password also answers 401: the login page shows it, it is no expired session.
  logIn: (password: string) => request('POST', '/api/organizer/session', { password }, { authenticated: false }),
  // The new-event form can be opened from its own address, without the list that offers prepareAnEvent: it is an entry point.
  prepareAnEvent: (event: PrepareAnEventBody) => request('POST', '/api/events', event),
  // An event page opened from its address only knows the id in it.
  showAnEvent: (id: string) => request('GET', `/api/events/${encodeURIComponent(id)}`),
}
