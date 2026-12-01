import { request } from './http'

export type EventView = {
  id: string
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
  status: EventStatus
  menu: MenuItemView[]
}

export type EventStatus = 'IN_PREPARATION' | 'OPEN' | 'CLOSED'

export type Category = 'DRINK' | 'FOOD'

export type MenuItemView = {
  id: string
  name: string
  category: Category
  priceCents: number
  servedInCup: boolean
  soldOut: boolean
}

export type MenuItemBody = {
  name: string
  category: Category
  priceCents: number
  servedInCup: boolean
}

const menuItemsPath = (eventId: string) => `/api/events/${encodeURIComponent(eventId)}/menu/items`
const menuItemPath = (eventId: string, itemId: string) => `${menuItemsPath(eventId)}/${encodeURIComponent(itemId)}`

export type PrepareAnEventBody = {
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
}

export const organizerApi = {
  checkSession: () => request('GET', '/api/organizer/session'),
  logIn: (password: string) => request('POST', '/api/organizer/session', { password }),
  logOut: () => request('DELETE', '/api/organizer/session'),
  prepareAnEvent: (event: PrepareAnEventBody) => request('POST', '/api/events', event),
  showAnEvent: (id: string) => request('GET', `/api/events/${encodeURIComponent(id)}`),
  addAMenuItem: (eventId: string, item: MenuItemBody) => request('POST', menuItemsPath(eventId), item),
  reviseAMenuItem: (eventId: string, itemId: string, item: MenuItemBody) =>
    request('PUT', menuItemPath(eventId, itemId), item),
  removeAMenuItem: (eventId: string, itemId: string) => request('DELETE', menuItemPath(eventId, itemId)),
}
