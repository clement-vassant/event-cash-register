import { screen, within } from '@testing-library/react'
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

export const villageFairInput: NewEventInput = {
  name: 'Village fair',
  date: '2027-06-14',
  cashFloat: '150',
  volunteerAccessCode: '4821',
}

export async function fillNewEventForm(user: UserEvent, input: Partial<NewEventInput> = {}) {
  const { name, date, cashFloat, volunteerAccessCode } = { ...villageFairInput, ...input }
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


export const MENU_ITEM_FIELDS = {
  name: 'Nom',
  price: 'Prix (€)',
} as const

export const CATEGORY_LABELS = { DRINK: 'Boissons', FOOD: 'Nourriture' } as const

export function menuRegion() {
  return screen.getByRole('region', { name: 'Carte' })
}

export function findMenuRegion() {
  return screen.findByRole('region', { name: 'Carte' })
}

export function menuTitle() {
  return within(menuRegion()).getByRole('heading', { level: 2, name: 'Carte' })
}

export function menuItems() {
  return within(within(menuRegion()).getByRole('list', { name: 'Articles de la carte' })).getAllByRole('listitem')
}

export function addItemForm() {
  return screen.getByRole('form', { name: 'Ajouter un article' })
}

export function findAddItemForm() {
  return screen.findByRole('form', { name: 'Ajouter un article' })
}

export function reviseItemForm(name: string) {
  return screen.getByRole('form', { name: `Corriger ${name}` })
}

export function removalConfirmation(name: string) {
  return screen.getByRole('group', { name: `Retirer « ${name} » de la carte ?` })
}

export function menuItemFields(form: HTMLElement) {
  const inForm = within(form)
  return {
    name: inForm.getByRole('textbox', { name: MENU_ITEM_FIELDS.name }),
    category: inForm.getByRole('group', { name: 'Catégorie' }),
    drink: inForm.getByRole('radio', { name: CATEGORY_LABELS.DRINK }),
    food: inForm.getByRole('radio', { name: CATEGORY_LABELS.FOOD }),
    price: inForm.getByRole('textbox', { name: MENU_ITEM_FIELDS.price }),
  }
}

export function addToMenuButton() {
  return screen.getByRole('button', { name: 'Ajouter à la carte' })
}

export function editButton(name: string) {
  return screen.getByRole('button', { name: `Modifier ${name}` })
}

export function removeButton(name: string) {
  return screen.getByRole('button', { name: `Retirer ${name}` })
}

export type MenuItemInput = {
  name: string
  category: 'DRINK' | 'FOOD'
  price: string
}

// Only the given fields are touched: the others keep what the form shows (its defaults, or the item being revised).
export async function fillMenuItemForm(user: UserEvent, form: HTMLElement, input: Partial<MenuItemInput>) {
  const fields = menuItemFields(form)
  if (input.name !== undefined) {
    await user.clear(fields.name)
    if (input.name !== '') await user.type(fields.name, input.name)
  }
  if (input.category !== undefined) {
    await user.click(input.category === 'DRINK' ? fields.drink : fields.food)
  }
  if (input.price !== undefined) {
    await user.clear(fields.price)
    if (input.price !== '') await user.type(fields.price, input.price)
  }
}

export const lemonadeInput: MenuItemInput = {
  name: 'Lemonade 25 cl',
  category: 'DRINK',
  price: '2,50',
}

export async function addMenuItem(user: UserEvent, input: Partial<MenuItemInput> = {}) {
  const form = await findAddItemForm()
  await fillMenuItemForm(user, form, { ...lemonadeInput, ...input })
  await user.click(addToMenuButton())
}

export async function openRevision(user: UserEvent, name: string) {
  await findMenuRegion()
  await user.click(editButton(name))
  return reviseItemForm(name)
}

export async function reviseMenuItem(user: UserEvent, name: string, input: Partial<MenuItemInput>) {
  const form = await openRevision(user, name)
  await fillMenuItemForm(user, form, input)
  await user.click(within(form).getByRole('button', { name: 'Enregistrer' }))
}

export async function askToRemove(user: UserEvent, name: string) {
  await findMenuRegion()
  await user.click(removeButton(name))
  return removalConfirmation(name)
}

export async function removeMenuItem(user: UserEvent, name: string) {
  const confirmation = await askToRemove(user, name)
  await user.click(within(confirmation).getByRole('button', { name: 'Retirer' }))
}

export const CUP_DEPOSIT_FIELD = 'Consigne gobelet (€)'

export function editCupDepositButton() {
  return screen.getByRole('button', { name: 'Modifier la consigne gobelet' })
}

export function cupDepositForm() {
  return screen.getByRole('form', { name: 'Modifier la consigne gobelet' })
}

export function cupDepositField() {
  return within(cupDepositForm()).getByRole('textbox', { name: CUP_DEPOSIT_FIELD })
}

// Intl writes "1,00 €" with a non-breaking space: the cup deposit line is matched with any space.
function cupDepositText(amount: string) {
  return (_: string, element: Element | null) =>
    element !== null &&
    element.children.length === 0 &&
    (element.textContent ?? '').replace(/\s+/g, ' ') === `Consigne gobelet : ${amount}`
}

export function cupDepositLine(amount: string) {
  return within(menuRegion()).getByText(cupDepositText(amount))
}

export async function findCupDepositLine(amount: string) {
  return within(await findMenuRegion()).findByText(cupDepositText(amount))
}

export async function openCupDeposit(user: UserEvent) {
  await findMenuRegion()
  await user.click(editCupDepositButton())
  return cupDepositForm()
}

export async function setCupDeposit(user: UserEvent, amount: string) {
  const form = await openCupDeposit(user)
  const field = cupDepositField()
  await user.clear(field)
  if (amount !== '') await user.type(field, amount)
  await user.click(within(form).getByRole('button', { name: 'Enregistrer' }))
}

export const PAYMENT_TERMINAL_LABELS = { AVAILABLE: 'Accepté', NONE: 'Non accepté' } as const

export type PaymentTerminalLabel = (typeof PAYMENT_TERMINAL_LABELS)[keyof typeof PAYMENT_TERMINAL_LABELS]

const EDIT_PAYMENT_TERMINAL = 'Modifier le paiement par carte bancaire'

function paymentTerminalText(value: 'accepté' | 'non accepté') {
  return `Paiement par carte bancaire : ${value}`
}

export function paymentTerminalLine(value: 'accepté' | 'non accepté') {
  return screen.getByText(paymentTerminalText(value))
}

export function findPaymentTerminalLine(value: 'accepté' | 'non accepté') {
  return screen.findByText(paymentTerminalText(value))
}

export function editPaymentTerminalButton() {
  return screen.getByRole('button', { name: EDIT_PAYMENT_TERMINAL })
}

export function queryEditPaymentTerminalButton() {
  return screen.queryByRole('button', { name: EDIT_PAYMENT_TERMINAL })
}

export function paymentTerminalForm() {
  return screen.getByRole('form', { name: EDIT_PAYMENT_TERMINAL })
}

export function queryPaymentTerminalForm() {
  return screen.queryByRole('form', { name: EDIT_PAYMENT_TERMINAL })
}

export function paymentTerminalChoice(label: PaymentTerminalLabel) {
  const choices = within(paymentTerminalForm()).getByRole('radiogroup', { name: 'Paiement par carte bancaire' })
  return within(choices).getByRole('radio', { name: label })
}

export async function openPaymentTerminal(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: EDIT_PAYMENT_TERMINAL }))
  return paymentTerminalForm()
}

export async function setPaymentTerminal(user: UserEvent, label: PaymentTerminalLabel) {
  const form = await openPaymentTerminal(user)
  await user.click(paymentTerminalChoice(label))
  await user.click(within(form).getByRole('button', { name: 'Enregistrer' }))
}

export const MY_EVENTS_PAGE = '/admin/events'

export function findMyEventsTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Mes événements' })
}

// One list item per event, each holding a link to the event page.
export async function findEventRows() {
  return within(await screen.findByRole('list', { name: 'Mes événements' })).findAllByRole('listitem')
}

export function eventLink(name: string) {
  return screen.getByRole('link', { name: new RegExp(`^${name}`) })
}

export const OPEN_THE_STAND = 'Ouvrir la buvette'

export function openTheStandButton() {
  return screen.getByRole('button', { name: OPEN_THE_STAND })
}

export function standOpeningConfirmation() {
  return screen.getByRole('group', { name: 'Ouvrir la buvette ?' })
}

export async function askToOpenTheStand(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: OPEN_THE_STAND }))
  return standOpeningConfirmation()
}

export async function openTheStand(user: UserEvent) {
  const confirmation = await askToOpenTheStand(user)
  await user.click(within(confirmation).getByRole('button', { name: 'Ouvrir' }))
}

export const SHARE_TITLE = 'Partager la caisse aux bénévoles'

export function shareSection() {
  return screen.getByRole('region', { name: SHARE_TITLE })
}

export function findShareSection() {
  return screen.findByRole('region', { name: SHARE_TITLE })
}
