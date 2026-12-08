import { request } from './http'
import type { Link } from './links'
import { volunteerDevice } from '../cashRegister/volunteerSession'

export type CashRegisterItemView = { id: string; name: string; priceCents: number }

export type CashRegisterView = {
  eventName: string
  menu: CashRegisterItemView[]
  lendsCups: boolean
  cupDepositCents: number
  _links: { takeAnOrder?: Link }
}

export type Order = { quantities: Record<string, number>; cups: number }

export type OrderLineView = {
  menuItemId: string
  name: string
  priceCents: number
  quantity: number
  amountCents: number
}

export type OrderView = {
  lines: OrderLineView[]
  cups: number
  cupDepositCents: number
  cupDepositTotalCents: number
  totalCents: number
  _links: { payAnOrderInCash?: Link; payAnOrderByCard?: Link }
}

export type PayAnOrderBody = Order & { saleId: string }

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
}
