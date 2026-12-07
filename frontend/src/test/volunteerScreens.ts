import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'

export function findEntryTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Caisse bénévoles' })
}

export function accessCodeField() {
  return screen.getByRole('textbox', { name: "Code d'accès" })
}

export function enterButton() {
  return screen.getByRole('button', { name: 'Entrer' })
}

export async function enterWith(user: UserEvent, accessCode: string) {
  await findEntryTitle()
  await user.type(accessCodeField(), accessCode)
  await user.click(enterButton())
}

export function findCashRegisterTitle(eventName: string) {
  return screen.findByRole('heading', { level: 1, name: eventName })
}

// One list item per menu item, in the order shown.
export function menuLines() {
  return within(screen.getByRole('list', { name: 'Carte' })).getAllByRole('listitem')
}
