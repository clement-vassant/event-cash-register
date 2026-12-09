import type { ApiResponse } from '../api/http'
import { codesOf, type SharedRefusal } from './menuRefusals'

export type CupDepositRefusal = { kind: 'amount'; message: string } | SharedRefusal

function sharedRefusalOf(response: ApiResponse, codes: string[]): SharedRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 409 && codes.includes('EVENT_NOT_IN_PREPARATION')) return { kind: 'notInPreparation' }
  return { kind: 'serverUnreachable' }
}

export function cupDepositRefusalOf(response: ApiResponse): CupDepositRefusal {
  const codes = codesOf(response.body) ?? []
  if (response.status === 400 && codes.includes('INVALID_CUP_DEPOSIT'))
    return { kind: 'amount', message: 'La consigne doit être supérieure à 0,00 €.' }
  // The stand stopped lending cups after the page was read: the event is shown again, as for any change made meanwhile.
  if (response.status === 409 && codes.includes('EVENT_LENDS_NO_CUPS')) return { kind: 'changedMeanwhile' }
  return sharedRefusalOf(response, codes)
}

export function cupLendingRefusalOf(response: ApiResponse): SharedRefusal {
  return sharedRefusalOf(response, codesOf(response.body) ?? [])
}
