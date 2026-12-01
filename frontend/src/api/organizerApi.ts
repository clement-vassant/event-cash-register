import { request } from './http'

export type EventView = {
  id: string
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
  status: 'IN_PREPARATION'
  menu: unknown[]
}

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
}
