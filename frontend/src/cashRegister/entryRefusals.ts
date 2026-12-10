import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type EntryRefusal =
  | { kind: 'wrongCode' }
  | { kind: 'notOpen' }
  | { kind: 'notFound' }
  | { kind: 'tooManyTries' }
  | { kind: 'standClosed' }
  | { kind: 'serverUnreachable' }

export function entryRefusalOf(response: ApiResponse): EntryRefusal {
  const codes = codesOf(response.body) ?? []
  if (response.status === 400 && codes.includes('WRONG_VOLUNTEER_ACCESS_CODE')) return { kind: 'wrongCode' }
  if (response.status === 409 && codes.includes('EVENT_NOT_OPEN')) return { kind: 'notOpen' }
  if (response.status === 409 && codes.includes('STAND_CLOSED')) return { kind: 'standClosed' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'notFound' }
  if (response.status === 429 && codes.includes('TOO_MANY_WRONG_ACCESS_CODES')) return { kind: 'tooManyTries' }
  return { kind: 'serverUnreachable' }
}
