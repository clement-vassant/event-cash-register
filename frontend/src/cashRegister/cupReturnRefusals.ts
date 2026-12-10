import type { ApiResponse } from '../api/http'
import { codesOf } from '../menu/menuRefusals'

export type CupReturnRefusal =
  | { kind: 'sessionExpired' }
  | { kind: 'eventGone' }
  | { kind: 'standClosed' }
  | { kind: 'notRecorded' }
  | { kind: 'serverUnreachable' }

// The screen sends 1 cup or more, at a stand that lends cups, under an id drawn anew at each change of the count:
// only cups kept on the phone, or a stand changed meanwhile, can bring these.
const NOT_RECORDED_CODES = ['NO_CUPS_TO_RETURN', 'STAND_LENDS_NO_CUPS', 'CUP_RETURN_ALREADY_RECORDED']

export function cupReturnRefusalOf(response: ApiResponse): CupReturnRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if (response.status === 409 && codes.includes('STAND_CLOSED')) return { kind: 'standClosed' }
  if ((response.status === 400 || response.status === 409) && codes.some((code) => NOT_RECORDED_CODES.includes(code))) {
    return { kind: 'notRecorded' }
  }
  return { kind: 'serverUnreachable' }
}
