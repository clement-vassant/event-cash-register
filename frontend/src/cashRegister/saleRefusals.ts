import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type CancellationRefusal =
  | { kind: 'sessionExpired' }
  | { kind: 'saleNotFound' }
  | { kind: 'saleAlreadyCancelled' }
  | { kind: 'standClosed' }
  | { kind: 'serverUnreachable' }

export function cancellationRefusalOf(response: ApiResponse): CancellationRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 404 && codes.includes('SALE_NOT_FOUND')) return { kind: 'saleNotFound' }
  if (response.status === 409 && codes.includes('SALE_ALREADY_CANCELLED')) return { kind: 'saleAlreadyCancelled' }
  if (response.status === 409 && codes.includes('STAND_CLOSED')) return { kind: 'standClosed' }
  return { kind: 'serverUnreachable' }
}
