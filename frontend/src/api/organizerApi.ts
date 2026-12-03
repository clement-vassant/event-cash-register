import { request } from './http'

export type EventView = {
  id: string
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
  status: 'IN_PREPARATION'
}

export type PrepareAnEventBody = {
  name: string
  date: string
  cashFloatCents: number
  volunteerAccessCode: string
}

export const organizerApi = {
  // A wrong password also answers 401: the login page shows it, it is no expired session.
  logIn: (password: string) => request('POST', '/api/organizer/session', { password }, { authenticated: false }),
  prepareAnEvent: (event: PrepareAnEventBody) => request('POST', '/api/events', event),
  showAnEvent: (id: string) => request('GET', `/api/events/${encodeURIComponent(id)}`),
}
