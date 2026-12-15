import { screen, waitFor, within } from '@testing-library/react'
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
export function descriptionListPairs(container: HTMLElement = document.body) {
  const normalize = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()
  const terms = within(container)
    .getAllByRole('term')
    .map((term) => normalize(term.textContent))
  const definitions = within(container)
    .getAllByRole('definition')
    .map((definition) => normalize(definition.textContent))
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

const EDIT_CUP_DEPOSIT = 'Modifier la consigne gobelet'

export function editCupDepositButton() {
  return screen.getByRole('button', { name: EDIT_CUP_DEPOSIT })
}

export function queryEditCupDepositButton() {
  return screen.queryByRole('button', { name: EDIT_CUP_DEPOSIT })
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

const LEND_CUPS = 'Prêter des gobelets consignés'

export function cupLendingSwitch() {
  return within(menuRegion()).getByRole('switch', { name: LEND_CUPS })
}

export async function findCupLendingSwitch() {
  return within(await findMenuRegion()).findByRole('switch', { name: LEND_CUPS })
}

export function queryCupLendingSwitch() {
  return screen.queryByRole('switch', { name: LEND_CUPS })
}

// One press is the whole gesture: the switch follows the one link it was given, to start or to stop lending cups.
export async function toggleCupLending(user: UserEvent) {
  await user.click(await findCupLendingSwitch())
}

const ACCEPT_CARD_PAYMENTS = 'Accepter le paiement par carte bancaire'

function paymentTerminalText(value: 'accepté' | 'non accepté') {
  return `Paiement par carte bancaire : ${value}`
}

export function paymentTerminalLine(value: 'accepté' | 'non accepté') {
  return screen.getByText(paymentTerminalText(value))
}

export function findPaymentTerminalLine(value: 'accepté' | 'non accepté') {
  return screen.findByText(paymentTerminalText(value))
}

export function paymentTerminalSwitch() {
  return screen.getByRole('switch', { name: ACCEPT_CARD_PAYMENTS })
}

export function findPaymentTerminalSwitch() {
  return screen.findByRole('switch', { name: ACCEPT_CARD_PAYMENTS })
}

export function queryPaymentTerminalSwitch() {
  return screen.queryByRole('switch', { name: ACCEPT_CARD_PAYMENTS })
}

// One press is the whole gesture: the switch asks for the value opposite to the one it shows.
export async function togglePaymentTerminal(user: UserEvent) {
  await user.click(await findPaymentTerminalSwitch())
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

export const CLOSE_THE_STAND = 'Clôturer la buvette'

const STAND_CLOSING_QUESTION = 'Clôturer la buvette ?'

// « Clôturer la buvette » of the page. While the dialog is open, the rest of the page is hidden from roles.
export function closeTheStandButton() {
  return screen.getByRole('button', { name: CLOSE_THE_STAND })
}

export function queryCloseTheStandButton() {
  return screen.queryByRole('button', { name: CLOSE_THE_STAND })
}

export function standClosingDialog() {
  return screen.getByRole('dialog', { name: STAND_CLOSING_QUESTION })
}

export function queryStandClosingDialog() {
  return screen.queryByRole('dialog', { name: STAND_CLOSING_QUESTION })
}

export async function askToCloseTheStand(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: CLOSE_THE_STAND }))
  return screen.findByRole('dialog', { name: STAND_CLOSING_QUESTION })
}

export async function closeTheStand(user: UserEvent) {
  const dialog = await askToCloseTheStand(user)
  await user.click(within(dialog).getByRole('button', { name: CLOSE_THE_STAND }))
  return dialog
}

export async function keepTheStandOpen(user: UserEvent) {
  const dialog = await askToCloseTheStand(user)
  await user.click(within(dialog).getByRole('button', { name: 'Garder la buvette ouverte' }))
}

// The dialog fades out before it leaves the page.
export async function waitForStandClosingDialogToClose() {
  await waitFor(() => expect(queryStandClosingDialog()).not.toBeInTheDocument())
}

export const eventReportPage = (eventId: string) => `/admin/events/${eventId}/report`

// « Bilan provisoire » while the stand is open, « Bilan » once it is closed.
export function reportLink(name: 'Bilan provisoire' | 'Bilan') {
  return screen.getByRole('link', { name })
}

export function queryReportLink(name: 'Bilan provisoire' | 'Bilan') {
  return screen.queryByRole('link', { name })
}

export function findReportTitle(name: 'Bilan provisoire' | 'Bilan') {
  return screen.findByRole('heading', { level: 1, name })
}

const normalized = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()

// Matches the innermost element that reads `expected`, Intl's non-breaking spaces read as plain spaces.
export function readingExactly(expected: string) {
  return (_: string, element: Element | null) =>
    element !== null &&
    normalized(element.textContent) === expected &&
    Array.from(element.children).every((child) => normalized(child.textContent) !== expected)
}

export function itemsSoldTable() {
  return within(screen.getByRole('region', { name: 'Détail par article' })).getByRole('table', {
    name: 'Détail par article',
  })
}

// Each row of the detail under its header, as the organizer reads it: the cells that hold a text, in order.
export function itemsSoldRows() {
  return within(itemsSoldTable())
    .getAllByRole('row')
    .slice(1)
    .map((row) => Array.from(row.children).map((cell) => normalized(cell.textContent)).filter((text) => text !== ''))
}

export const STAND_SETUP_TITLE = "Reprendre la carte et les réglages d'un événement"
export const CHOOSE_A_STAND_SETUP = 'Choisir un événement'
export const STAND_SETUPS_TO_COPY = 'Reprendre la carte et les réglages'

export const standSetupRecapTitle = (name: string) => `Reprendre « ${name} » ?`

export function findStandSetupRegion() {
  return screen.findByRole('region', { name: STAND_SETUP_TITLE })
}

export function queryStandSetupRegion() {
  return screen.queryByRole('region', { name: STAND_SETUP_TITLE })
}

// Opens the list of the events whose stand setup can be copied.
export async function chooseAStandSetup(user: UserEvent) {
  const region = await findStandSetupRegion()
  await user.click(within(region).getByRole('button', { name: CHOOSE_A_STAND_SETUP }))
  return screen.findByRole('dialog', { name: STAND_SETUPS_TO_COPY })
}

// Opens the recap of what copying the stand setup of `name` changes.
export async function reviewAStandSetup(user: UserEvent, name: string) {
  const dialog = await chooseAStandSetup(user)
  await user.click(within(dialog).getByRole('button', { name }))
  return screen.findByRole('dialog', { name: standSetupRecapTitle(name) })
}

export async function copyAStandSetup(user: UserEvent, name: string) {
  const dialog = await reviewAStandSetup(user, name)
  await user.click(within(dialog).getByRole('button', { name: 'Reprendre' }))
  return dialog
}

export async function waitForStandSetupDialogToClose() {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

// Matches an accessible name or a text that reads `expected`, Intl's non-breaking spaces read as plain spaces.
export function readingAs(expected: string) {
  return (text: string) => normalized(text) === expected
}

export function salesRegion() {
  return screen.getByRole('region', { name: 'Ventes' })
}

export function findSalesRegion() {
  return screen.findByRole('region', { name: 'Ventes' })
}

export function querySalesRegion() {
  return screen.queryByRole('region', { name: 'Ventes' })
}

// The sales listed under the heading of a day, hour after hour: the items of its lists, not those of a sale opened in it.
export function salesOfDay(day: string) {
  const group = within(salesRegion()).getByRole('group', { name: day })
  return within(group)
    .getAllByRole('list')
    .filter((list) => list.hasAttribute('aria-labelledby'))
    .flatMap(itemsOf)
}

// The sales listed under the heading of an hour, such as « 15 h ».
export function salesOfHour(hour: string) {
  return itemsOf(within(salesRegion()).getByRole('list', { name: hour }))
}

function itemsOf(list: HTMLElement) {
  return Array.from(list.children).filter((child) => child.tagName === 'LI')
}

// The button of each sale, folded or open.
export function saleSummaries() {
  return within(salesRegion())
    .getAllByRole('button')
    .filter((button) => button.hasAttribute('aria-expanded'))
}

// The time of each sale, in the order the page lists them.
export function saleTimes() {
  return saleSummaries().map((summary) => normalized(summary.textContent).split(' ')[0])
}

// The folded sale paid at `time`, as the organizer presses it to open it.
export function saleSummary(time: string) {
  return within(salesRegion()).getByRole('button', { name: (name) => normalized(name).startsWith(`${time} `) })
}

// Opens the sale paid at `time` and reads what it holds, one text per line.
export async function openSale(user: UserEvent, time: string) {
  await user.click(saleSummary(time))
  const opened = await within(salesRegion()).findByRole('region', {
    name: (name) => normalized(name).startsWith(`${time} `),
  })
  return within(opened)
    .getAllByRole('listitem')
    .map((line) => normalized(line.textContent))
}

// The region of the sale paid at `time`, once it is open.
export function openedSale(time: string) {
  return within(salesRegion()).getByRole('region', { name: (name) => normalized(name).startsWith(`${time} `) })
}

// « Annuler la vente » of the sale paid at `time`, once it is open. While the dialog is open, the page behind is hidden
// from roles: look for the buttons of the dialog with its own helpers.
export function cancelTheSaleButton(time: string) {
  return within(openedSale(time)).getByRole('button', { name: 'Annuler la vente' })
}

export function queryCancelTheSaleButton(time: string) {
  return within(openedSale(time)).queryByRole('button', { name: 'Annuler la vente' })
}

export function saleCancellationDialog() {
  return screen.getByRole('dialog')
}

export function findSaleCancellationDialog(question: string) {
  return screen.findByRole('dialog', { name: readingAs(question) })
}

export function querySaleCancellationDialog() {
  return screen.queryByRole('dialog')
}

// The dialog fades out before it leaves the page.
export async function waitForSaleCancellationDialogToClose() {
  await waitFor(() => expect(querySaleCancellationDialog()).not.toBeInTheDocument())
}

export function confirmSaleCancellationButton() {
  return within(saleCancellationDialog()).getByRole('button', { name: 'Annuler la vente' })
}

export function keepTheSaleButton() {
  return within(saleCancellationDialog()).getByRole('button', { name: 'Garder la vente' })
}

// Opens the sale paid at `time`, then asks to cancel it: the dialog named by its question.
export async function startCancellingTheSale(user: UserEvent, time: string, question: string) {
  await openSale(user, time)
  await user.click(cancelTheSaleButton(time))
  return findSaleCancellationDialog(question)
}

export async function cancelTheSale(user: UserEvent, time: string, question: string) {
  await startCancellingTheSale(user, time, question)
  await user.click(confirmSaleCancellationButton())
}

// The message in the sale paid at `time`, once the dialog has closed and given the page back to assistive technologies.
export function findSaleMessage(time: string, role: 'status' | 'alert') {
  return waitFor(() => within(openedSale(time)).getByRole(role))
}
