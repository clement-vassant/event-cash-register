import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type StandOpeningRefusal =
  | { kind: 'notInPreparation' }
  | { kind: 'emptyMenu' }
  | { kind: 'changedMeanwhile' }
  | { kind: 'eventGone' }
  | { kind: 'sessionExpired' }
  | { kind: 'serverUnreachable' }

export function standOpeningRefusalOf(response: ApiResponse): StandOpeningRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 409 && codes.includes('EVENT_NOT_IN_PREPARATION')) return { kind: 'notInPreparation' }
  if (response.status === 409 && codes.includes('EMPTY_MENU')) return { kind: 'emptyMenu' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  return { kind: 'serverUnreachable' }
}
