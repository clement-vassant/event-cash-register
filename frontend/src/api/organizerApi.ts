import { request } from './http'
import type * as schema from './schema'

export type EventView = schema.EventResponse
export type EventStatus = EventView['status']
export type Category = schema.MenuItemBody['category']
export type MenuItemView = schema.MenuItemResponse
export type MenuItemBody = schema.MenuItemBody
export type CupDepositBody = schema.CupDepositBody
export type PaymentTerminalBody = schema.PaymentTerminalBody
export type PrepareAnEventBody = schema.PrepareAnEventBody
export type PreparedEvent = schema.PreparedEventResponse
export type EventSummaryView = schema.EventSummaryResponse
export type MyEvents = schema.MyEventsResponse
export type EventReportView = schema.EventReportResponse
export type StandSetupToCopyView = NonNullable<EventView['standSetupsToCopy']>[number]
export type SalesView = schema.SalesResponse
export type ListedSaleView = schema.ListedSaleResponse

export const organizerApi = {
  listMyEvents: () => request('GET', '/api/events'),
  // A wrong password also answers 401: the login page shows it, it is no expired session.
  logIn: (password: string) => request('POST', '/api/organizer/session', { password }, { authenticated: false }),
  // Only for the new-event form opened from its own address: from "Mes événements", it follows prepareAnEvent.
  prepareAnEvent: (event: PrepareAnEventBody) => request('POST', '/api/events', event),
  // An event page opened from its address only knows the id in it.
  showAnEvent: (id: string) => request('GET', `/api/events/${encodeURIComponent(id)}`),
}
