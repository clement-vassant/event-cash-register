import { cleanup, screen, waitFor, within } from '@testing-library/react'
import {
  cupDepositRefused,
  cupDepositWriteNetworkError,
  cupDepositWritePending,
  cupDepositWriteServerError,
  cupDepositWriteUnauthorized,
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
  cupDepositField,
  cupDepositLine,
  editButton,
  editCupDepositButton,
  findCupDepositLine,
  findMenuRegion,
  menuRegion,
  openCupDeposit,
  openRevision,
  setCupDeposit,
  CUP_DEPOSIT_FIELD,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const setHref = setTheCupDepositHref(villageFair.id)

const SAVED = 'Consigne gobelet enregistrée.'
const NEGATIVE = 'La consigne ne peut pas être négative.'
const INVALID_AMOUNT = 'Montant invalide'
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const HELP = 'Mettez 0 si la buvette ne prête pas de gobelets.'
const SETTINGS_FROZEN = 'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'

const lemonade = menuItem({ id: LEMONADE_ID, name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 })

function villageFairLending(cupDepositCents: number): EventView {
  return { ...villageFair, cupDepositCents, lendsCups: true }
}

function cupDepositFormOrNull() {
  return screen.queryByRole('form', { name: 'Modifier la consigne gobelet' })
}

async function announcement(text: string) {
  const message = await within(menuRegion()).findByText(text)
  expect(message.closest('[role="status"]')).not.toBeNull()
  return message
}

describe('Cup deposit of the event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('display', () => {
    it('shows "Consigne gobelet : aucune" with "Modifier" for a new event', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
      expect(editCupDepositButton()).toBeInTheDocument()
    })

    it('shows the cup deposit in euros when the stand lends cups', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      renderAppAt(eventPage)

      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
    })

    it('shows "aucune" from lendsCups, as the API tells it, without reading the amount', async () => {
      server.use(...eventWithMenu({ ...villageFair, cupDepositCents: 100, lendsCups: false }))
      renderAppAt(eventPage)

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
    })

    it('hides "Modifier" when the API does not offer to set the cup deposit', async () => {
      server.use(...eventWithMenu(villageFairLending(100), { unavailable: ['setTheCupDeposit'] }))
      renderAppAt(eventPage)

      await findCupDepositLine('1,00 €')

      expect(screen.queryByRole('button', { name: 'Modifier la consigne gobelet' })).not.toBeInTheDocument()
    })
  })

  describe('editing', () => {
    it('opens the form in place, filled with the current cup deposit', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await openCupDeposit(user)

      expect(cupDepositField()).toHaveValue('1,00')
      expect(cupDepositField()).toHaveAccessibleDescription(HELP)
      expect(screen.queryByText(/^Consigne gobelet :/)).not.toBeInTheDocument()
    })

    it('puts the focus on the amount when the form opens', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await openCupDeposit(user)

      expect(cupDepositField()).toHaveFocus()
    })

    it('sets the cup deposit in cents through the setTheCupDeposit link of the event', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      await announcement(SAVED)
      expect(requestsTo('PUT', setHref)).toHaveLength(1)
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: 100 })
    })

    it('shows the cup deposit the API stored and confirms "Consigne gobelet enregistrée."', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      await announcement(SAVED)
      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('still shows the cup deposit once the page is reloaded', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await setCupDeposit(user, '1,00')
      await announcement(SAVED)

      cleanup()
      renderAppAt(eventPage)

      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
    })

    it('replaces a cup deposit of 1,00 € with "2"', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '2')

      expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: 200 })
    })

    it('shows "aucune" once the cup deposit is set to 0', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '0')

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: 0 })
    })

    it('puts the focus back on "Modifier" once the cup deposit is saved', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      await announcement(SAVED)
      await waitFor(() => expect(editCupDepositButton()).toHaveFocus())
    })

    it('disables the save button, labelled "Enregistrement…", while the cup deposit is being saved', async () => {
      server.use(cupDepositWritePending(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      expect(await screen.findByRole('button', { name: 'Enregistrement…' })).toBeDisabled()
    })

    it('cancels without calling the API and keeps the cup deposit', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      const form = await openCupDeposit(user)
      await user.clear(cupDepositField())
      await user.type(cupDepositField(), '5')

      await user.click(within(form).getByRole('button', { name: 'Annuler' }))

      expect(cupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
      expect(requestsTo('PUT', setHref)).toHaveLength(0)
      expect(editCupDepositButton()).toHaveFocus()
    })

    it('opens only one edit at a time in the menu', async () => {
      server.use(...eventWithMenu({ ...villageFair, menu: [lemonade] }))
      const { user } = renderAppAt(eventPage)
      await openRevision(user, 'Lemonade 25 cl')

      await user.click(editCupDepositButton())

      expect(screen.queryByRole('form', { name: 'Corriger Lemonade 25 cl' })).not.toBeInTheDocument()
      await user.click(editButton('Lemonade 25 cl'))
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
    })
  })

  describe('refusals', () => {
    it.each(['', 'abc', '1,0,0'])(
      'shows "Montant invalide" for "%s" and sends nothing to the API',
      async (typed) => {
        server.use(...eventWithMenu(villageFair))
        const { user } = renderAppAt(eventPage)

        await setCupDeposit(user, typed)

        const field = screen.getByRole('textbox', { name: CUP_DEPOSIT_FIELD })
        expect(field).toHaveAccessibleDescription(INVALID_AMOUNT)
        expect(field).toBeInvalid()
        expect(requestsTo('PUT', setHref)).toHaveLength(0)
      },
    )

    it('shows "La consigne ne peut pas être négative." and keeps the cup deposit', async () => {
      server.use(cupDepositRefused(400, 'NEGATIVE_CUP_DEPOSIT'), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '-1,00')

      expect(await screen.findByText(NEGATIVE)).toBeInTheDocument()
      expect(await lastRequestTo('PUT', setHref).json()).toEqual({ cupDepositCents: -100 })
      expect(cupDepositField()).toHaveAccessibleDescription(NEGATIVE)
      expect(cupDepositField()).toHaveValue('-1,00')
      expect(cupDepositField()).toHaveFocus()
      await user.click(screen.getByRole('button', { name: 'Annuler' }))
      expect(cupDepositLine('aucune')).toBeInTheDocument()
    })

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(cupDepositRefused(404, 'EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

      await setCupDeposit(user, '1,00')

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it('shows the event as another organizer left it when it changed meanwhile', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(cupDepositRefused(409, 'EVENT_CHANGED_MEANWHILE'), ...eventFound(villageFairLending(200)))

      await setCupDeposit(user, '1,00')

      expect(await within(menuRegion()).findByRole('alert')).toHaveTextContent(EVENT_CHANGED_MEANWHILE)
      expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
    })

    it('says the menu can no longer change and keeps the cup deposit when the stand opened meanwhile', async () => {
      server.use(...eventWithMenu(villageFairLending(100)))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(
        cupDepositRefused(409, 'EVENT_NOT_IN_PREPARATION'),
        ...eventFound({ ...villageFairLending(100), menu: [lemonade], status: 'OPEN' }),
      )

      await setCupDeposit(user, '2,00')

      expect(await within(menuRegion()).findByRole('alert')).toHaveTextContent(SETTINGS_FROZEN)
      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
      expect(cupDepositFormOrNull()).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Modifier la consigne gobelet' })).not.toBeInTheDocument()
    })

    it('keeps what was typed when the server cannot be reached', async () => {
      server.use(cupDepositWriteNetworkError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      const form = screen.getByRole('form', { name: 'Modifier la consigne gobelet' })
      expect(await within(form).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
      expect(cupDepositField()).toHaveValue('1,00')
    })

    it('treats an unexpected answer as an unreachable server', async () => {
      server.use(cupDepositWriteServerError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      const form = screen.getByRole('form', { name: 'Modifier la consigne gobelet' })
      expect(await within(form).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(cupDepositWriteUnauthorized(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await setCupDeposit(user, '1,00')

      // The event page always holds an empty live region (role status): wait for the login page first.
      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })
  })
})
