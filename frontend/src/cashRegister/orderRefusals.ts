import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type OrderRefusal =
  | { kind: 'sessionExpired' }
  | { kind: 'eventGone' }
  | { kind: 'staleOrder' }
  | { kind: 'saleAlreadyRecorded' }
  | { kind: 'standClosed' }
  | { kind: 'serverUnreachable' }

// Only an order kept on the phone can hold these: the screen itself sends items of the menu, at 1 or more.
const STALE_ORDER_CODES = [
  'MENU_ITEM_NOT_FOUND',
  'STAND_LENDS_NO_CUPS',
  'INVALID_QUANTITY',
  'INVALID_CUP_COUNT',
  'NOTHING_TO_PAY',
]

export function orderRefusalOf(response: ApiResponse): OrderRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if ((response.status === 400 || response.status === 404) && codes.some((code) => STALE_ORDER_CODES.includes(code))) {
    return { kind: 'staleOrder' }
  }
  if (response.status === 409 && codes.includes('SALE_ALREADY_RECORDED')) return { kind: 'saleAlreadyRecorded' }
  if (response.status === 409 && codes.includes('STAND_CLOSED')) return { kind: 'standClosed' }
  return { kind: 'serverUnreachable' }
}
