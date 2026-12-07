import type { ApiResponse } from '../api/http'
import { codesOf, type SharedRefusal } from './menuRefusals'

export type CupDepositRefusal = { kind: 'amount'; message: string } | SharedRefusal

export function cupDepositRefusalOf(response: ApiResponse): CupDepositRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body) ?? []
  if (response.status === 400 && codes.includes('NEGATIVE_CUP_DEPOSIT'))
    return { kind: 'amount', message: 'La consigne ne peut pas être négative.' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 409 && codes.includes('EVENT_NOT_IN_PREPARATION')) return { kind: 'notInPreparation' }
  return { kind: 'serverUnreachable' }
}
