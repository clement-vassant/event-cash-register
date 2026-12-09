import { cleanup, screen, waitFor, within } from '@testing-library/react'
import {
  eventFound,
  eventLoadFailsOnce,
  eventNotFound,
  eventSelfHref,
  eventWithMenu,
  LEMONADE_ID,
  menuItem,
  organizerSession,
  paymentTerminalRefused,
  paymentTerminalWriteNetworkError,
  paymentTerminalWritePending,
  paymentTerminalWriteServerError,
  paymentTerminalWriteUnauthorized,
  setThePaymentTerminalHref,
  storedSessionToken,
  villageFair,
  type EventView,
} from '../test/organizerApi'
import {
  findMenuRegion,
  findPaymentTerminalLine,
  findPaymentTerminalSwitch,
  menuRegion,
  paymentTerminalLine,
  paymentTerminalSwitch,
  queryPaymentTerminalSwitch,
  togglePaymentTerminal,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const setHref = setThePaymentTerminalHref(villageFair.id)

const SAVED = 'Paiement par carte bancaire enregistré.'
const STAND_FROZEN =
  'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const RELOAD_FAILED = "Impossible de recharger l'événement. Rechargez la page."

const lemonade = menuItem({ id: LEMONADE_ID, name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 })

const cashOnlyVillageFair: EventView = { ...villageFair, paymentTerminal: 'NONE' }
const openVillageFair: EventView = { ...villageFair, menu: [lemonade], status: 'OPEN' }

async function announcement(text: string) {
  const message = await screen.findByText(text)
  expect(message.closest('[role="status"]')).not.toBeNull()
  return message
}

// An open event repeats the frozen sentence under "Carte": only the alert of the payment terminal is looked for.
async function alertOutsideTheMenu(text: string) {
  const outsideTheMenu = () =>
    screen
      .queryAllByRole('alert')
      .filter((alert) => alert.textContent?.includes(text) && !menuRegion().contains(alert))
  await waitFor(() => expect(outsideTheMenu()).toHaveLength(1))
  return outsideTheMenu()[0]
}

describe('Payment terminal of the event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('display', () => {
    it('shows "Paiement par carte bancaire : accepté" with the switch on for a new event', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).toBeChecked()
      expect(paymentTerminalSwitch()).toBeEnabled()
    })

    it('shows "Paiement par carte bancaire : non accepté" with the switch off when the stand has no payment terminal', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).not.toBeChecked()
    })

    it('shows the line between the event information and the menu, outside the menu section', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      const line = await findPaymentTerminalLine('accepté')

      const accessCode = screen.getByText("Code d'accès bénévoles")
      expect(line).toHaveAttribute('data-focus', 'payment-terminal-line')
      expect(menuRegion()).not.toContainElement(line)
      expect(menuRegion()).not.toContainElement(paymentTerminalSwitch())
      expect(accessCode.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(line.compareDocumentPosition(menuRegion()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('no longer offers "Modifier" nor a form to change the setting', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      await findPaymentTerminalSwitch()

      expect(screen.queryByRole('button', { name: 'Modifier le paiement par carte bancaire' })).not.toBeInTheDocument()
      expect(screen.queryByRole('form', { name: 'Modifier le paiement par carte bancaire' })).not.toBeInTheDocument()
      expect(screen.queryByRole('radio', { name: 'Accepté' })).not.toBeInTheDocument()
    })

    it('hides the switch and keeps the line when the API does not offer to set the payment terminal', async () => {
      server.use(...eventWithMenu(villageFair, { unavailable: ['setThePaymentTerminal'] }))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalSwitch()).not.toBeInTheDocument()
    })

    it('hides the switch and keeps the line when the stand is open', async () => {
      server.use(...eventFound({ ...openVillageFair, paymentTerminal: 'NONE' }))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalSwitch()).not.toBeInTheDocument()
    })

    it('keeps the sentence about the open stand under "Carte"', async () => {
      server.use(...eventFound(openVillageFair))
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(within(menu).getByText(STAND_FROZEN)).toBeInTheDocument()
      expect(screen.getAllByText(STAND_FROZEN)).toHaveLength(1)
    })
  })

  describe('switching', () => {
    it('sends NONE at once through the setThePaymentTerminal link of the event when the switch is turned off', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      await announcement(SAVED)
      expect(requestsTo('PUT', setHref)).toHaveLength(1)
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ paymentTerminal: 'NONE' })
    })

    it('shows "non accepté" and the switch off as the API stored it, and confirms "Paiement par carte bancaire enregistré."', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      await announcement(SAVED)
      expect(paymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).not.toBeChecked()
      expect(paymentTerminalSwitch()).toBeEnabled()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('accepts card payments again, sending AVAILABLE and showing "accepté" with the switch on', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).toBeChecked()
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ paymentTerminal: 'AVAILABLE' })
    })

    it('still shows "non accepté" once the page is reloaded', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await togglePaymentTerminal(user)
      await announcement(SAVED)

      cleanup()
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).not.toBeChecked()
    })

    it('keeps the focus on the switch once the payment terminal is saved', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      await announcement(SAVED)
      await waitFor(() => expect(paymentTerminalSwitch()).toHaveFocus())
    })

    it('disables the switch while the payment terminal is being saved', async () => {
      server.use(paymentTerminalWritePending(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      await waitFor(() => expect(paymentTerminalSwitch()).toBeDisabled())
      expect(requestsTo('PUT', setHref)).toHaveLength(1)
    })

    it('no longer confirms the previous save once the switch is pressed again', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await togglePaymentTerminal(user)
      await announcement(SAVED)
      server.use(paymentTerminalWritePending())

      await togglePaymentTerminal(user)

      await waitFor(() => expect(screen.queryByText(SAVED)).not.toBeInTheDocument())
    })
  })

  describe('refusals', () => {
    it('says the settings can no longer change, keeps "accepté" and hides the switch when the stand opened meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_NOT_IN_PREPARATION'), ...eventFound(openVillageFair))

      await togglePaymentTerminal(user)

      expect(await alertOutsideTheMenu(STAND_FROZEN)).toBeInTheDocument()
      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalSwitch()).not.toBeInTheDocument()
    })

    it('puts the focus on the line when the stand opened meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_NOT_IN_PREPARATION'), ...eventFound(openVillageFair))

      await togglePaymentTerminal(user)

      await alertOutsideTheMenu(STAND_FROZEN)
      await waitFor(() => expect(paymentTerminalLine('accepté')).toHaveFocus())
    })

    it('shows the event as another organizer left it when it changed meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_CHANGED_MEANWHILE'), ...eventFound(cashOnlyVillageFair))

      await togglePaymentTerminal(user)

      expect(await alertOutsideTheMenu(EVENT_CHANGED_MEANWHILE)).toBeInTheDocument()
      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).not.toBeChecked()
      expect(paymentTerminalSwitch()).toBeEnabled()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })

    it('keeps the focus on the switch when the event changed meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_CHANGED_MEANWHILE'), ...eventFound(cashOnlyVillageFair))

      await togglePaymentTerminal(user)

      await alertOutsideTheMenu(EVENT_CHANGED_MEANWHILE)
      await waitFor(() => expect(paymentTerminalSwitch()).toHaveFocus())
    })

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

      await togglePaymentTerminal(user)

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it('keeps "accepté" and the switch on, ready for another try, when the server cannot be reached', async () => {
      server.use(paymentTerminalWriteNetworkError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      expect(await alertOutsideTheMenu(SERVER_UNREACHABLE)).toBeInTheDocument()
      expect(paymentTerminalLine('accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).toBeChecked()
      expect(paymentTerminalSwitch()).toBeEnabled()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })

    it('keeps "non accepté" and the switch off when an unexpected answer is treated as an unreachable server', async () => {
      server.use(paymentTerminalWriteServerError(), ...eventWithMenu(cashOnlyVillageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      expect(await alertOutsideTheMenu(SERVER_UNREACHABLE)).toBeInTheDocument()
      expect(paymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(paymentTerminalSwitch()).not.toBeChecked()
      expect(paymentTerminalSwitch()).toBeEnabled()
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(paymentTerminalWriteUnauthorized(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await togglePaymentTerminal(user)

      // The event page always holds an empty live region (role status): wait for the login page first.
      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })

    it('asks to reload the page, without confirming, when the event cannot be read again once saved', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(...eventLoadFailsOnce(villageFair.id))

      await togglePaymentTerminal(user)

      expect(await alertOutsideTheMenu(RELOAD_FAILED)).toBeInTheDocument()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
    })
  })
})
