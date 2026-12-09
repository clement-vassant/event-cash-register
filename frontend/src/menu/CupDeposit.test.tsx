import { cleanup, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import type { HttpHandler } from 'msw'
import {
  cupDepositRefused,
  cupDepositWriteNetworkError,
  cupDepositWritePending,
  cupDepositWriteServerError,
  cupDepositWriteUnauthorized,
  cupLendingHref,
  cupLendingRefused,
  cupLendingWriteNetworkError,
  cupLendingWritePending,
  cupLendingWriteServerError,
  cupLendingWriteSlow,
  cupLendingWriteUnauthorized,
  eventFound,
  eventNotFound,
  eventSelfHref,
  eventWithMenu,
  LEMONADE_ID,
  menuItem,
  organizerSession,
  setTheCupDepositHref,
  storedSessionToken,
  villageFair,
  type EventView,
} from '../test/organizerApi'
import {
  addItemForm,
  cupDepositField,
  cupDepositLine,
  cupLendingSwitch,
  editButton,
  editCupDepositButton,
  findCupDepositLine,
  findCupLendingSwitch,
  findMenuRegion,
  menuRegion,
  openCupDeposit,
  openRevision,
  queryCupLendingSwitch,
  queryEditCupDepositButton,
  setCupDeposit,
  toggleCupLending,
  CUP_DEPOSIT_FIELD,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const setHref = setTheCupDepositHref(villageFair.id)
const lendingHref = cupLendingHref(villageFair.id)

const SAVED = 'Consigne gobelet enregistrée.'
const ABOVE_ZERO = 'La consigne doit être supérieure à 0,00 €.'
const INVALID_AMOUNT = 'Montant invalide'
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const FORMER_HELP = 'Mettez 0 si la buvette ne prête pas de gobelets.'
const SETTINGS_FROZEN = 'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'

const lemonade = menuItem({ id: LEMONADE_ID, name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 })

function villageFairLending(cupDepositCents: number): EventView {
  return { ...villageFair, cupDepositCents, lendsCups: true }
}

function withItsStandOpen(event: EventView): EventView {
  return { ...event, menu: [lemonade], status: 'OPEN' }
}

function cupDepositFormOrNull() {
  return screen.queryByRole('form', { name: 'Modifier la consigne gobelet' })
}

async function announcement(text: string) {
  const message = await within(menuRegion()).findByText(text)
  expect(message.closest('[role="status"]')).not.toBeNull()
  return message
}

function findMenuAlert() {
  return within(menuRegion()).findByRole('alert')
}

type Line = 'aucune' | '1,00 €'
type SharedRefusalCode = 'EVENT_NOT_IN_PREPARATION' | 'EVENT_CHANGED_MEANWHILE' | 'EVENT_NOT_FOUND'

// A change of the cup deposit line: what the page shows before it, the gesture, and the API refusing it.
type Gesture = {
  doing: string
  shown: EventView
  line: Line
  act: (user: UserEvent) => Promise<void>
  refused: (code: SharedRefusalCode) => HttpHandler
}

const startingToLendCups: Gesture = {
  doing: 'starting to lend cups',
  shown: villageFair,
  line: 'aucune',
  act: toggleCupLending,
  refused: cupLendingRefused,
}

const stoppingLendingCups: Gesture = {
  doing: 'stopping lending cups',
  shown: villageFairLending(100),
  line: '1,00 €',
  act: toggleCupLending,
  refused: cupLendingRefused,
}

const settingTheCupDeposit: Gesture = {
  doing: 'setting the cup deposit to 2,00 €',
  shown: villageFairLending(100),
  line: '1,00 €',
  act: (user) => setCupDeposit(user, '2,00'),
  refused: (code) => cupDepositRefused(code === 'EVENT_NOT_FOUND' ? 404 : 409, code),
}

const switchGestures = [startingToLendCups, stoppingLendingCups]
const everyGesture = [startingToLendCups, stoppingLendingCups, settingTheCupDeposit]

describe('Cup deposit of the event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('display', () => {
    it('shows "Consigne gobelet : aucune" with the switch off for a new event', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
      expect(cupLendingSwitch()).not.toBeChecked()
      expect(cupLendingSwitch()).toBeEnabled()
    })

    it('offers no "Modifier" while the stand lends no cups', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      await findCupLendingSwitch()

      expect(queryEditCupDepositButton()).not.toBeInTheDocument()
    })

    it('shows the cup deposit in euros with the switch on when the stand lends cups', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      renderAppAt(eventPage)

      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupLendingSwitch()).toBeChecked()
      expect(cupLendingSwitch()).toBeEnabled()
    })

    it('offers "Modifier" while the stand lends cups', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      renderAppAt(eventPage)

      await findCupDepositLine('1,00 €')

      expect(editCupDepositButton()).toBeEnabled()
    })

    it('shows "aucune" from lendsCups, as the API tells it, without reading the amount', async () => {
      server.use(...eventWithMenu({ ...villageFair, cupDepositCents: 100, lendsCups: false }))
      renderAppAt(eventPage)

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
    })

    it('turns the switch on from lendsCups, as the API tells it, without reading the amount', async () => {
      server.use(...eventWithMenu(villageFairLending(0)))
      renderAppAt(eventPage)

      expect(await findCupLendingSwitch()).toBeChecked()
    })

    it('hides "Modifier" when the API does not offer to set the cup deposit', async () => {
      server.use(...eventWithMenu(villageFairLending(100), { unavailable: ['setTheCupDeposit'] }))
      renderAppAt(eventPage)

      await findCupDepositLine('1,00 €')

      expect(queryEditCupDepositButton()).not.toBeInTheDocument()
    })

    it.each([
      { action: 'start', event: villageFair, relation: 'startLendingCups', line: 'aucune' },
      { action: 'stop', event: villageFairLending(100), relation: 'stopLendingCups', line: '1,00 €' },
    ] as const)(
      'hides the switch and keeps "$line" when the API does not offer to $action lending cups',
      async ({ event, relation, line }) => {
        server.use(...eventWithMenu(event, { unavailable: [relation] }))
        renderAppAt(eventPage)

        expect(await findCupDepositLine(line)).toBeInTheDocument()
        expect(queryCupLendingSwitch()).not.toBeInTheDocument()
      },
    )

    it.each([
      { event: villageFairLending(100), line: '1,00 €' },
      { event: villageFair, line: 'aucune' },
    ] as const)(
      'shows "$line" with neither the switch nor "Modifier" when the stand is open',
      async ({ event, line }) => {
        server.use(...eventFound(withItsStandOpen(event)))
        renderAppAt(eventPage)

        expect(await findCupDepositLine(line)).toBeInTheDocument()
        expect(queryCupLendingSwitch()).not.toBeInTheDocument()
        expect(queryEditCupDepositButton()).not.toBeInTheDocument()
      },
    )
  })

  describe('switching', () => {
    it('starts lending cups at once through the startLendingCups link of the event, without sending any amount', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await announcement(SAVED)
      expect(requestsTo('PUT', lendingHref)).toHaveLength(1)
      expect(await lastRequestTo('PUT', lendingHref).text()).toBe('')
      expect(requestsTo('PUT', setHref)).toHaveLength(0)
    })

    it('shows "1,00 €", the switch on and "Modifier" as the API stored them, and confirms "Consigne gobelet enregistrée."', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await announcement(SAVED)
      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupLendingSwitch()).toBeChecked()
      expect(cupLendingSwitch()).toBeEnabled()
      expect(editCupDepositButton()).toBeEnabled()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('still shows "1,00 €" with the switch on once the page is reloaded', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await toggleCupLending(user)
      await announcement(SAVED)

      cleanup()
      renderAppAt(eventPage)

      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupLendingSwitch()).toBeChecked()
    })

    it('stops lending cups at once through the stopLendingCups link of the event', async () => {
      server.use(...eventWithMenu(villageFairLending(200)))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await announcement(SAVED)
      expect(requestsTo('DELETE', lendingHref)).toHaveLength(1)
      expect(await lastRequestTo('DELETE', lendingHref).text()).toBe('')
      expect(requestsTo('PUT', lendingHref)).toHaveLength(0)
    })

    it('shows "aucune", the switch off and no "Modifier" as the API stored them, and confirms "Consigne gobelet enregistrée."', async () => {
      server.use(...eventWithMenu(villageFairLending(200)))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await announcement(SAVED)
      expect(cupDepositLine('aucune')).toBeInTheDocument()
      expect(cupLendingSwitch()).not.toBeChecked()
      expect(cupLendingSwitch()).toBeEnabled()
      expect(queryEditCupDepositButton()).not.toBeInTheDocument()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('still shows "aucune" with the switch off once the page is reloaded', async () => {
      server.use(...eventWithMenu(villageFairLending(200)))
      const { user } = renderAppAt(eventPage)
      await toggleCupLending(user)
      await announcement(SAVED)

      cleanup()
      renderAppAt(eventPage)

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
      expect(cupLendingSwitch()).not.toBeChecked()
    })

    it('shows "1,00 €" again, as the API starts it, when a stand that lent cups at 2,00 € lends them again', async () => {
      server.use(...eventWithMenu(villageFairLending(200)))
      const { user } = renderAppAt(eventPage)
      await toggleCupLending(user)
      await findCupDepositLine('aucune')
      await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())

      await toggleCupLending(user)

      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupLendingSwitch()).toBeChecked()
    })

    it('shows the 2,00 € set meanwhile when the stand already lends cups', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findCupDepositLine('aucune')
      server.use(...eventWithMenu(villageFairLending(200)))

      await toggleCupLending(user)

      expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
      expect(cupLendingSwitch()).toBeChecked()
      expect(requestsTo('PUT', lendingHref)).toHaveLength(1)
    })

    it('shows "aucune" when the stand already stopped lending cups meanwhile', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await findCupDepositLine('1,00 €')
      server.use(...eventWithMenu(villageFair))

      await toggleCupLending(user)

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
      expect(cupLendingSwitch()).not.toBeChecked()
      expect(requestsTo('DELETE', lendingHref)).toHaveLength(1)
    })

    it.each(switchGestures)('keeps the focus on the switch once $doing is saved', async ({ shown, act }) => {
      server.use(...eventWithMenu(shown))
      const { user } = renderAppAt(eventPage)

      await act(user)

      await announcement(SAVED)
      await waitFor(() => expect(cupLendingSwitch()).toHaveFocus())
    })

    it('disables the switch while cup lending is being saved', async () => {
      server.use(cupLendingWritePending(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await waitFor(() => expect(cupLendingSwitch()).toBeDisabled())
      expect(requestsTo('PUT', lendingHref)).toHaveLength(1)
    })

    it('disables "Modifier" while cup lending is being saved', async () => {
      server.use(cupLendingWritePending(), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await waitFor(() => expect(cupLendingSwitch()).toBeDisabled())
      expect(editCupDepositButton()).toBeDisabled()
    })

    it('keeps the focus where the organizer moved it while cup lending was being saved', async () => {
      server.use(cupLendingWriteSlow(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await toggleCupLending(user)
      await waitFor(() => expect(cupLendingSwitch()).toBeDisabled())
      const itemName = within(addItemForm()).getByRole('textbox', { name: 'Nom' })

      await user.click(itemName)

      await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())
      expect(itemName).toHaveFocus()
    })

    it('leaves the switch off and "aucune" until the API has answered', async () => {
      server.use(cupLendingWritePending(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await waitFor(() => expect(cupLendingSwitch()).toBeDisabled())
      expect(cupLendingSwitch()).not.toBeChecked()
      expect(cupDepositLine('aucune')).toBeInTheDocument()
    })

    it('no longer confirms the previous save once the switch is pressed again', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await toggleCupLending(user)
      await announcement(SAVED)
      await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())
      server.use(cupLendingWritePending())

      await toggleCupLending(user)

      await waitFor(() => expect(screen.queryByText(SAVED)).not.toBeInTheDocument())
    })
  })

  describe('editing the amount', () => {
    it('opens the form in place, filled with the current cup deposit', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await openCupDeposit(user)

      expect(cupDepositField()).toHaveValue('1,00')
      expect(screen.queryByText(/^Consigne gobelet :/)).not.toBeInTheDocument()
    })

    it('replaces the whole line with the form, switch included', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await findCupLendingSwitch()

      await openCupDeposit(user)

      expect(queryCupLendingSwitch()).not.toBeInTheDocument()
    })

    it('no longer tells to type 0 for a stand that lends no cups', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await openCupDeposit(user)

      expect(screen.queryByText(FORMER_HELP)).not.toBeInTheDocument()
      expect(cupDepositField()).not.toHaveAccessibleDescription()
    })

    it('puts the focus on the amount when the form opens', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await openCupDeposit(user)

      expect(cupDepositField()).toHaveFocus()
    })

    it('sets the cup deposit in cents through the setTheCupDeposit link of the event', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      await announcement(SAVED)
      expect(requestsTo('PUT', setHref)).toHaveLength(1)
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: 200 })
    })

    it('shows the cup deposit the API stored and confirms "Consigne gobelet enregistrée."', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      await announcement(SAVED)
      expect(cupDepositLine('2,00 €')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('still shows the cup deposit once the page is reloaded', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await setCupDeposit(user, '2,00')
      await announcement(SAVED)

      cleanup()
      renderAppAt(eventPage)

      expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
    })

    it('replaces a cup deposit of 1,00 € with "2"', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2')

      expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: 200 })
    })

    it('sends the same amount again and confirms "Consigne gobelet enregistrée."', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      await announcement(SAVED)
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: 100 })
      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
    })

    it('puts the focus back on "Modifier" once the cup deposit is saved', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      await announcement(SAVED)
      await waitFor(() => expect(editCupDepositButton()).toHaveFocus())
    })

    it('disables the save button, labelled "Enregistrement…", while the cup deposit is being saved', async () => {
      server.use(cupDepositWritePending(), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      expect(await screen.findByRole('button', { name: 'Enregistrement…' })).toBeDisabled()
    })

    it('cancels without calling the API and keeps the cup deposit', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      const form = await openCupDeposit(user)
      await user.clear(cupDepositField())
      await user.type(cupDepositField(), '2,00')

      await user.click(within(form).getByRole('button', { name: 'Annuler' }))

      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
      expect(requestsTo('PUT', setHref)).toHaveLength(0)
      expect(editCupDepositButton()).toHaveFocus()
    })

    it('shows the switch again, still on, once the edit is cancelled', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      const form = await openCupDeposit(user)

      await user.click(within(form).getByRole('button', { name: 'Annuler' }))

      expect(cupLendingSwitch()).toBeChecked()
      expect(cupLendingSwitch()).toBeEnabled()
    })

    it('opens only one edit at a time in the menu', async () => {
      server.use(...eventWithMenu({ ...villageFairLending(100), menu: [lemonade] }))
      const { user } = renderAppAt(eventPage)
      await openRevision(user, 'Lemonade 25 cl')

      await user.click(editCupDepositButton())

      expect(screen.queryByRole('form', { name: 'Corriger Lemonade 25 cl' })).not.toBeInTheDocument()
      await user.click(editButton('Lemonade 25 cl'))
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
    })
  })

  describe('refusals of the amount', () => {
    it.each(['', 'abc', '1,0,0'])(
      'shows "Montant invalide" for "%s" and sends nothing to the API',
      async (typed) => {
        server.use(...eventWithMenu(villageFairLending(100)))
        const { user } = renderAppAt(eventPage)

        await setCupDeposit(user, typed)

        const field = screen.getByRole('textbox', { name: CUP_DEPOSIT_FIELD })
        expect(field).toHaveAccessibleDescription(INVALID_AMOUNT)
        expect(field).toBeInvalid()
        expect(requestsTo('PUT', setHref)).toHaveLength(0)
      },
    )

    it.each([
      { typed: '0', cents: 0 },
      { typed: '-1,00', cents: -100 },
    ])(
      'shows "La consigne doit être supérieure à 0,00 €." under the amount when the API refuses "$typed", and keeps what was typed',
      async ({ typed, cents }) => {
        server.use(cupDepositRefused(400, 'INVALID_CUP_DEPOSIT'), ...eventWithMenu(villageFairLending(100)))
        const { user } = renderAppAt(eventPage)

        await setCupDeposit(user, typed)

        expect(await screen.findByText(ABOVE_ZERO)).toBeInTheDocument()
        expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: cents })
        expect(cupDepositField()).toHaveAccessibleDescription(ABOVE_ZERO)
        expect(cupDepositField()).toBeInvalid()
        expect(cupDepositField()).toHaveValue(typed)
        expect(cupDepositField()).toHaveFocus()
      },
    )

    it('still shows "1,00 €" once a refused amount of 0 is given up', async () => {
      server.use(cupDepositRefused(400, 'INVALID_CUP_DEPOSIT'), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await setCupDeposit(user, '0')
      await screen.findByText(ABOVE_ZERO)

      await user.click(screen.getByRole('button', { name: 'Annuler' }))

      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })

    it('closes the form, says the event changed and shows "aucune" when the stand stopped lending cups meanwhile', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(cupDepositRefused(409, 'EVENT_LENDS_NO_CUPS'), ...eventFound(villageFair))

      await setCupDeposit(user, '2,00')

      expect(await findMenuAlert()).toHaveTextContent(EVENT_CHANGED_MEANWHILE)
      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
      expect(queryEditCupDepositButton()).not.toBeInTheDocument()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })

    it('shows the switch off, ready to lend cups again, when the stand stopped lending cups meanwhile', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(cupDepositRefused(409, 'EVENT_LENDS_NO_CUPS'), ...eventFound(villageFair))

      await setCupDeposit(user, '2,00')

      await findCupDepositLine('aucune')
      expect(cupLendingSwitch()).not.toBeChecked()
      expect(cupLendingSwitch()).toBeEnabled()
    })

    it('keeps what was typed when the server cannot be reached', async () => {
      server.use(cupDepositWriteNetworkError(), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      const form = screen.getByRole('form', { name: 'Modifier la consigne gobelet' })
      expect(await within(form).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
      expect(cupDepositField()).toHaveValue('2,00')
    })

    it('treats an unexpected answer as an unreachable server', async () => {
      server.use(cupDepositWriteServerError(), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      const form = screen.getByRole('form', { name: 'Modifier la consigne gobelet' })
      expect(await within(form).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(cupDepositWriteUnauthorized(), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2,00')

      // The event page always holds an empty live region (role status): wait for the login page first.
      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })
  })

  describe('refusals of the switch', () => {
    it('says the server cannot be reached under "Carte" and keeps "aucune" and the switch off, ready for another try', async () => {
      server.use(cupLendingWriteNetworkError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      expect(await findMenuAlert()).toHaveTextContent(SERVER_UNREACHABLE)
      expect(cupDepositLine('aucune')).toBeInTheDocument()
      await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())
      expect(cupLendingSwitch()).not.toBeChecked()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })

    it('says the server cannot be reached under "Carte" and keeps "1,00 €", the switch on and "Modifier"', async () => {
      server.use(cupLendingWriteNetworkError(), ...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      expect(await findMenuAlert()).toHaveTextContent(SERVER_UNREACHABLE)
      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
      await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())
      expect(cupLendingSwitch()).toBeChecked()
      expect(editCupDepositButton()).toBeEnabled()
      expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
    })

    it('keeps "aucune" and the switch off when an unexpected answer is treated as an unreachable server', async () => {
      server.use(cupLendingWriteServerError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      expect(await findMenuAlert()).toHaveTextContent(SERVER_UNREACHABLE)
      expect(cupDepositLine('aucune')).toBeInTheDocument()
      await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())
      expect(cupLendingSwitch()).not.toBeChecked()
    })

    it('gives the focus back to the switch, ready for another try, when the server cannot be reached', async () => {
      server.use(cupLendingWriteNetworkError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      await findMenuAlert()
      await waitFor(() => expect(cupLendingSwitch()).toHaveFocus())
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(cupLendingWriteUnauthorized(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await toggleCupLending(user)

      // The event page always holds an empty live region (role status): wait for the login page first.
      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })
  })

  describe('when the stand opened, or the event changed or disappeared meanwhile', () => {
    it.each(everyGesture)(
      'says the settings can no longer change and keeps "$line" with neither the switch nor "Modifier" when $doing after the stand opened',
      async ({ shown, line, act, refused }) => {
        server.use(...eventWithMenu(shown))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refused('EVENT_NOT_IN_PREPARATION'), ...eventFound(withItsStandOpen(shown)))

        await act(user)

        expect(await findMenuAlert()).toHaveTextContent(SETTINGS_FROZEN)
        await screen.findByText('Ouverte')
        expect(cupDepositLine(line)).toBeInTheDocument()
        expect(queryCupLendingSwitch()).not.toBeInTheDocument()
        expect(queryEditCupDepositButton()).not.toBeInTheDocument()
        expect(cupDepositFormOrNull()).not.toBeInTheDocument()
        expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
      },
    )

    it.each(everyGesture)(
      'puts the focus on the line when $doing after the stand opened',
      async ({ shown, line, act, refused }) => {
        server.use(...eventWithMenu(shown))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refused('EVENT_NOT_IN_PREPARATION'), ...eventFound(withItsStandOpen(shown)))

        await act(user)

        await screen.findByText('Ouverte')
        await waitFor(() => expect(cupDepositLine(line)).toHaveFocus())
      },
    )

    it.each(everyGesture)(
      'says the event changed and shows it as another organizer left it, at 2,00 €, when $doing after their change',
      async ({ shown, act, refused }) => {
        server.use(...eventWithMenu(shown))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refused('EVENT_CHANGED_MEANWHILE'), ...eventFound(villageFairLending(200)))

        await act(user)

        expect(await findMenuAlert()).toHaveTextContent(EVENT_CHANGED_MEANWHILE)
        expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
        await waitFor(() => expect(cupLendingSwitch()).toBeEnabled())
        expect(cupLendingSwitch()).toBeChecked()
        expect(cupDepositFormOrNull()).not.toBeInTheDocument()
        expect(screen.queryByText(SAVED)).not.toBeInTheDocument()
      },
    )

    it.each(switchGestures)(
      'gives the focus back to the switch when $doing after the change of another organizer',
      async ({ shown, act, refused }) => {
        server.use(...eventWithMenu(shown))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refused('EVENT_CHANGED_MEANWHILE'), ...eventFound(villageFairLending(200)))

        await act(user)

        await findCupDepositLine('2,00 €')
        await waitFor(() => expect(cupLendingSwitch()).toHaveFocus())
      },
    )

    it.each(everyGesture)(
      'shows that the event does not exist when it disappeared before $doing',
      async ({ shown, act, refused }) => {
        server.use(...eventWithMenu(shown))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refused('EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

        await act(user)

        expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
      },
    )
  })
})
