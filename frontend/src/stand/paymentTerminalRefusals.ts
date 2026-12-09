import type { ApiResponse } from '../api/http'
import { codesOf, type SharedRefusal } from '../menu/menuRefusals'

export type PaymentTerminalRefusal = Exclude<SharedRefusal, { kind: 'itemGone' }>

export function paymentTerminalRefusalOf(response: ApiResponse): PaymentTerminalRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 409 && codes.includes('EVENT_NOT_IN_PREPARATION')) return { kind: 'notInPreparation' }
  return { kind: 'serverUnreachable' }
}
