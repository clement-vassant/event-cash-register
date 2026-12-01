import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { ORGANIZER_PASSWORD } from './organizerApi'

export const NEW_EVENT_FIELDS = {
  name: "Nom de l'événement",
  date: 'Date',
  cashFloat: 'Fond de caisse (€)',
  volunteerAccessCode: "Code d'accès bénévoles",
} as const

export const ACCESS_CODE_HELP =
  '4 à 6 chiffres, à donner aux bénévoles. Vous le retrouverez sur la page de l\'événement.'

export function passwordField() {
  return screen.getByLabelText('Mot de passe')
}

export async function signIn(user: UserEvent, password: string = ORGANIZER_PASSWORD) {
  await user.type(await screen.findByLabelText('Mot de passe'), password)
  await user.click(screen.getByRole('button', { name: 'Se connecter' }))
}

export function nameField() {
  return screen.getByRole('textbox', { name: NEW_EVENT_FIELDS.name })
}

export function dateField() {
  return screen.getByLabelText(NEW_EVENT_FIELDS.date)
}

// A text field, not type="number": the organizer types French amounts such as "150,50".
export function cashFloatField() {
  return screen.getByRole('textbox', { name: NEW_EVENT_FIELDS.cashFloat })
}

export function volunteerAccessCodeField() {
  return screen.getByRole('textbox', { name: NEW_EVENT_FIELDS.volunteerAccessCode })
}

export function prepareButton() {
  return screen.getByRole('button', { name: "Préparer l'événement" })
}

export type NewEventInput = {
  name: string
  date: string
  cashFloat: string
  volunteerAccessCode: string
}

export const villageFeteInput: NewEventInput = {
  name: 'Fête du village',
  date: '2027-06-14',
  cashFloat: '150',
  volunteerAccessCode: '4821',
}

export async function fillNewEventForm(user: UserEvent, input: Partial<NewEventInput> = {}) {
  const { name, date, cashFloat, volunteerAccessCode } = { ...villageFeteInput, ...input }
  await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })
  if (name !== '') await user.type(nameField(), name)
  if (date !== '') await user.type(dateField(), date)
  if (cashFloat !== '') await user.type(cashFloatField(), cashFloat)
  if (volunteerAccessCode !== '') await user.type(volunteerAccessCodeField(), volunteerAccessCode)
}

export async function prepareEvent(user: UserEvent, input: Partial<NewEventInput> = {}) {
  await fillNewEventForm(user, input)
  await user.click(prepareButton())
}

// Reads the <dl> of a page as [term, definition] pairs, with Intl's non-breaking spaces turned into plain spaces.
export function descriptionListPairs() {
  const normalize = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()
  const terms = screen.getAllByRole('term').map((term) => normalize(term.textContent))
  const definitions = screen.getAllByRole('definition').map((definition) => normalize(definition.textContent))
  return terms.map((term, index) => [term, definitions[index]])
}
