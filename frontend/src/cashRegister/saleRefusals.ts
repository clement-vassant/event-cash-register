import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type CancellationRefusal =
  | { kind: 'sessionExpired' }
  | { kind: 'eventGone' }
  | { kind: 'saleNotFound' }
  | { kind: 'serverUnreachable' }

export function cancellationRefusalOf(response: ApiResponse): CancellationRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if (response.status === 404 && codes.includes('SALE_NOT_FOUND')) return { kind: 'saleNotFound' }
  return { kind: 'serverUnreachable' }
}
