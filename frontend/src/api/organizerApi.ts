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
  cashRegisterPath?: string
  _links: { self: Link; addAMenuItem?: Link; setTheCupDeposit?: Link; openTheStand?: Link }
}

export type EventStatus = 'IN_PREPARATION' | 'OPEN'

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
  listMyEvents: () => request('GET', '/api/events'),
  // A wrong password also answers 401: the login page shows it, it is no expired session.
  logIn: (password: string) => request('POST', '/api/organizer/session', { password }, { authenticated: false }),
  // Only for the new-event form opened from its own address: from "Mes événements", it follows prepareAnEvent.
  prepareAnEvent: (event: PrepareAnEventBody) => request('POST', '/api/events', event),
  // An event page opened from its address only knows the id in it.
  showAnEvent: (id: string) => request('GET', `/api/events/${encodeURIComponent(id)}`),
}
