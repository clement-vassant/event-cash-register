import type { ApiResponse } from '../api/http'

export type MenuItemField = 'name' | 'price'
export type MenuItemFieldErrors = Partial<Record<MenuItemField, string>>

const FIELD_REFUSALS: Record<string, { field: MenuItemField; message: string }> = {
  EMPTY_MENU_ITEM_NAME: { field: 'name', message: "Le nom de l'article est obligatoire." },
  MENU_ITEM_NAME_TOO_LONG: { field: 'name', message: 'Le nom ne doit pas dépasser 40 caractères.' },
  MENU_ITEM_NAME_ALREADY_TAKEN: { field: 'name', message: 'Un article porte déjà ce nom sur la carte.' },
  INVALID_PRICE: { field: 'price', message: 'Le prix doit être supérieur à 0,00 €.' },
}

// The refusals the menu section answers the same way, whatever the write.
export type SharedRefusal =
  | { kind: 'changedMeanwhile' }
  | { kind: 'itemGone' }
  | { kind: 'eventGone' }
  | { kind: 'notInPreparation' }
  | { kind: 'sessionExpired' }
  | { kind: 'serverUnreachable' }

export type MenuWriteRefusal = { kind: 'fields'; errors: MenuItemFieldErrors } | SharedRefusal

export function codesOf(body: unknown): string[] | null {
  const codes = (body as { errors?: unknown } | null)?.errors
  return Array.isArray(codes) && codes.every((code) => typeof code === 'string') ? codes : null
}

export function refusalOf(response: ApiResponse): MenuWriteRefusal {
  if (response.status === 401) return { kind: 'sessionExpired' }
  const codes = codesOf(response.body)
  if (codes === null || codes.length === 0) return { kind: 'serverUnreachable' }
  if (response.status === 409 && codes.includes('EVENT_CHANGED_MEANWHILE')) return { kind: 'changedMeanwhile' }
  if (response.status === 409 && codes.includes('EVENT_NOT_IN_PREPARATION')) return { kind: 'notInPreparation' }
  if (response.status === 404 && codes.includes('MENU_ITEM_NOT_FOUND')) return { kind: 'itemGone' }
  if (response.status === 404 && codes.includes('EVENT_NOT_FOUND')) return { kind: 'eventGone' }
  if (response.status !== 400 && response.status !== 409) return { kind: 'serverUnreachable' }
  const errors: MenuItemFieldErrors = {}
  for (const code of codes) {
    const refusal = FIELD_REFUSALS[code]
    if (refusal === undefined) return { kind: 'serverUnreachable' }
    errors[refusal.field] ??= refusal.message
  }
  return { kind: 'fields', errors }
}
