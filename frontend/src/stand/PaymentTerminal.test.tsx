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
  editPaymentTerminalButton,
  findMenuRegion,
  findPaymentTerminalLine,
  menuRegion,
  openPaymentTerminal,
  paymentTerminalChoice,
  paymentTerminalForm,
  paymentTerminalLine,
  queryEditPaymentTerminalButton,
  queryPaymentTerminalForm,
  setPaymentTerminal,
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
    it('shows "Paiement par carte bancaire : accepté" with "Modifier" for a new event', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(editPaymentTerminalButton()).toBeEnabled()
    })

    it('shows "Paiement par carte bancaire : non accepté" when the stand has no payment terminal', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
    })

    it('shows the line between the event information and the menu, outside the menu section', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      const line = await findPaymentTerminalLine('accepté')

      const accessCode = screen.getByText("Code d'accès bénévoles")
      expect(menuRegion()).not.toContainElement(line)
      expect(accessCode.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(line.compareDocumentPosition(menuRegion()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('hides "Modifier" when the API does not offer to set the payment terminal', async () => {
      server.use(...eventWithMenu(villageFair, { unavailable: ['setThePaymentTerminal'] }))
      renderAppAt(eventPage)

      await findPaymentTerminalLine('accepté')

      expect(queryEditPaymentTerminalButton()).not.toBeInTheDocument()
    })

    it('hides "Modifier" and keeps the line when the stand is open', async () => {
      server.use(...eventFound({ ...openVillageFair, paymentTerminal: 'NONE' }))
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(queryEditPaymentTerminalButton()).not.toBeInTheDocument()
    })

    it('keeps the sentence about the open stand under "Carte"', async () => {
      server.use(...eventFound(openVillageFair))
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(within(menu).getByText(STAND_FROZEN)).toBeInTheDocument()
      expect(screen.getAllByText(STAND_FROZEN)).toHaveLength(1)
    })
  })

  describe('editing', () => {
    it('opens the two choices in place, with "Accepté" checked for a stand that has a payment terminal', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      const form = await openPaymentTerminal(user)

      expect(paymentTerminalChoice('Accepté')).toBeChecked()
      expect(paymentTerminalChoice('Non accepté')).not.toBeChecked()
      expect(within(form).getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
      expect(within(form).getByRole('button', { name: 'Annuler' })).toBeEnabled()
      expect(screen.queryByText(/^Paiement par carte bancaire :/)).not.toBeInTheDocument()
    })

    it('opens with "Non accepté" checked for a stand that has no payment terminal', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      const { user } = renderAppAt(eventPage)

      await openPaymentTerminal(user)

      expect(paymentTerminalChoice('Non accepté')).toBeChecked()
      expect(paymentTerminalChoice('Accepté')).not.toBeChecked()
    })

    it('puts the focus on the checked choice when the form opens', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      const { user } = renderAppAt(eventPage)

      await openPaymentTerminal(user)

      await waitFor(() => expect(paymentTerminalChoice('Non accepté')).toHaveFocus())
    })

    it('sends NONE through the setThePaymentTerminal link of the event when "Non accepté" is saved', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

      await announcement(SAVED)
      expect(requestsTo('PUT', setHref)).toHaveLength(1)
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ paymentTerminal: 'NONE' })
    })

    it('shows "non accepté" as the API stored it and confirms "Paiement par carte bancaire enregistré."', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

      await announcement(SAVED)
      expect(paymentTerminalLine('non accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalForm()).not.toBeInTheDocument()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('accepts card payments again, sending AVAILABLE and showing "accepté"', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Accepté')

      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ paymentTerminal: 'AVAILABLE' })
    })

    it('sends the choice even when it was left unchanged', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      const form = await openPaymentTerminal(user)

      await user.click(within(form).getByRole('button', { name: 'Enregistrer' }))

      await announcement(SAVED)
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ paymentTerminal: 'AVAILABLE' })
    })

    it('still shows "non accepté" once the page is reloaded', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await setPaymentTerminal(user, 'Non accepté')
      await announcement(SAVED)

      cleanup()
      renderAppAt(eventPage)

      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
    })

    it('puts the focus back on "Modifier" once the payment terminal is saved', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

      await announcement(SAVED)
      await waitFor(() => expect(editPaymentTerminalButton()).toHaveFocus())
    })

    it('disables the save button, labelled "Enregistrement…", while the payment terminal is being saved', async () => {
      server.use(paymentTerminalWritePending(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

      expect(await within(paymentTerminalForm()).findByRole('button', { name: 'Enregistrement…' })).toBeDisabled()
    })

    it('cancels without calling the API, keeps "accepté" and puts the focus back on "Modifier"', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      const form = await openPaymentTerminal(user)
      await user.click(paymentTerminalChoice('Non accepté'))

      await user.click(within(form).getByRole('button', { name: 'Annuler' }))

      expect(paymentTerminalLine('accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalForm()).not.toBeInTheDocument()
      expect(requestsTo('PUT', setHref)).toHaveLength(0)
      await waitFor(() => expect(editPaymentTerminalButton()).toHaveFocus())
    })

    it('no longer confirms the previous save once the form is opened again', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await setPaymentTerminal(user, 'Non accepté')
      await announcement(SAVED)

      await openPaymentTerminal(user)

      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })
  })

  describe('refusals', () => {
    it('says the settings can no longer change, keeps "accepté" and hides "Modifier" when the stand opened meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_NOT_IN_PREPARATION'), ...eventFound(openVillageFair))

      await setPaymentTerminal(user, 'Non accepté')

      expect(await alertOutsideTheMenu(STAND_FROZEN)).toBeInTheDocument()
      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalForm()).not.toBeInTheDocument()
      expect(queryEditPaymentTerminalButton()).not.toBeInTheDocument()
    })

    it('puts the focus on the line when the stand opened meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_NOT_IN_PREPARATION'), ...eventFound(openVillageFair))

      await setPaymentTerminal(user, 'Non accepté')

      await alertOutsideTheMenu(STAND_FROZEN)
      await waitFor(() => expect(paymentTerminalLine('accepté')).toHaveFocus())
    })

    it('shows the event as another organizer left it when it changed meanwhile', async () => {
      server.use(...eventWithMenu(cashOnlyVillageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('non accepté')
      server.use(paymentTerminalRefused('EVENT_CHANGED_MEANWHILE'), ...eventFound(villageFair))

      await setPaymentTerminal(user, 'Non accepté')

      expect(await alertOutsideTheMenu(EVENT_CHANGED_MEANWHILE)).toBeInTheDocument()
      expect(await findPaymentTerminalLine('accepté')).toBeInTheDocument()
      expect(queryPaymentTerminalForm()).not.toBeInTheDocument()
      await waitFor(() => expect(editPaymentTerminalButton()).toHaveFocus())
    })

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findPaymentTerminalLine('accepté')
      server.use(paymentTerminalRefused('EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

      await setPaymentTerminal(user, 'Non accepté')

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it('keeps the choice and the form when the server cannot be reached', async () => {
      server.use(paymentTerminalWriteNetworkError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

      expect(await within(paymentTerminalForm()).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
      expect(paymentTerminalChoice('Non accepté')).toBeChecked()
      expect(within(paymentTerminalForm()).getByRole('button', { name: 'Enregistrer' })).toBeEnabled()
    })

    it('treats an unexpected answer as an unreachable server', async () => {
      server.use(paymentTerminalWriteServerError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

      expect(await within(paymentTerminalForm()).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(paymentTerminalWriteUnauthorized(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setPaymentTerminal(user, 'Non accepté')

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

      await setPaymentTerminal(user, 'Non accepté')

      expect(await alertOutsideTheMenu(RELOAD_FAILED)).toBeInTheDocument()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
      expect(queryPaymentTerminalForm()).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
    })
  })
})
