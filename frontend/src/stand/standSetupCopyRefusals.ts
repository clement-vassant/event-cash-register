import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type StandSetupCopyRefusal =
  | { kind: 'menuNotEmpty' }
  | { kind: 'nothingToCopy' }
  | { kind: 'notInPreparation' }
  | { kind: 'changedMeanwhile' }
  | { kind: 'eventGone' }
  | { kind: 'sessionExpired' }
  | { kind: 'serverUnreachable' }

// EVENT_NOT_FOUND does not tell which of the two events is gone: the page finds out by reading its event again.
export function standSetupCopyRefusalOf(response: ApiResponse): StandSetupCopyRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 409 && codes.includes('MENU_NOT_EMPTY')) return { kind: 'menuNotEmpty' }
  if (response.status === 409 && codes.includes('NOTHING_TO_COPY')) return { kind: 'nothingToCopy' }
  if (response.status === 409 && codes.includes('EVENT_NOT_IN_PREPARATION')) return { kind: 'notInPreparation' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  return { kind: 'serverUnreachable' }
}
