import { request } from './http'
import type { Link } from './links'
import type * as schema from './schema'
import { volunteerDevice } from '../cashRegister/volunteerSession'

export type CashRegisterItemView = schema.CashRegisterItemResponse
export type CashRegisterView = schema.CashRegisterResponse
export type Order = schema.TakeAnOrderBody
export type OrderLineView = schema.OrderLineResponse
export type OrderView = schema.OrderResponse
export type PayAnOrderBody = schema.PayAnOrderBody
export type SaleView = schema.SaleResponse
export type ReturnCupsBody = schema.ReturnCupsBody
export type CupReturnView = schema.CupReturnResponse

const cashRegisterPath = (eventId: string) => `/api/cash-registers/${encodeURIComponent(eventId)}`

export const volunteerApi = {
  enterTheCashRegister: (eventId: string, accessCode: string) =>
    request(
      'POST',
      `${cashRegisterPath(eventId)}/session`,
      { accessCode },
      { authenticated: false, headers: { 'X-Device-Id': volunteerDevice() } },
    ),
  showTheCashRegister: (eventId: string, token: string) =>
    request('GET', cashRegisterPath(eventId), undefined, { bearer: token }),
  // followLink would send the organizer's token: the cash register follows its links with the volunteer's.
  takeAnOrder: (link: Link, token: string, order: Order) =>
    request(link.method, link.href, order, { bearer: token }),
  payAnOrder: (link: Link, token: string, body: PayAnOrderBody) => request(link.method, link.href, body, { bearer: token }),
  cancelASale: (link: Link, token: string) => request(link.method, link.href, undefined, { bearer: token }),
  returnCups: (link: Link, token: string, body: ReturnCupsBody) => request(link.method, link.href, body, { bearer: token }),
}
