import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type StandClosingRefusal =
  | { kind: 'standClosed' }
  | { kind: 'changedMeanwhile' }
  | { kind: 'eventGone' }
  | { kind: 'sessionExpired' }
  | { kind: 'serverUnreachable' }

// EVENT_NOT_OPEN cannot come from the screen, which offers to close only an open stand: it reads as any other failure.
export function standClosingRefusalOf(response: ApiResponse): StandClosingRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 409 && codes.includes('STAND_CLOSED')) return { kind: 'standClosed' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  return { kind: 'serverUnreachable' }
}
