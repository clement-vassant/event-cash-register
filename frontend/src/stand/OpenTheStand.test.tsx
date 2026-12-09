import { screen, waitFor, within } from '@testing-library/react'
import {
  eventFound,
  eventNotFound,
  eventSelfHref,
  eventWithMenu,
  LEMONADE_ID,
  menuItem,
  openTheStandHref,
  organizerSession,
  PANCAKE_ID,
  standOpeningNetworkError,
  standOpeningPending,
  standOpeningRefused,
  standOpeningServerError,
  standOpeningUnauthorizedOnce,
  storedSessionToken,
  villageFair,
  type EventView,
} from '../test/organizerApi'
import {
  askToOpenTheStand,
  findCupDepositLine,
  findMenuRegion,
  findShareSection,
  menuItems,
  menuRegion,
  OPEN_THE_STAND,
  openTheStand,
  openTheStandButton,
  SHARE_TITLE,
  signIn,
  standOpeningConfirmation,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const openingHref = openTheStandHref(villageFair.id)

const ADD_AN_ITEM_FIRST = 'Ajoutez au moins un article pour ouvrir la buvette.'
const STAND_OPEN = 'La buvette est ouverte.'
const SETTINGS_FROZEN = 'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'
const NOT_IN_PREPARATION = "La buvette est déjà ouverte : la page montre son état actuel."
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'

const lemonade = menuItem({ id: LEMONADE_ID, name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 })
const pancake = menuItem({ id: PANCAKE_ID, name: 'Pancake', category: 'FOOD', priceCents: 250 })

const preparedVillageFair: EventView = {
  ...villageFair,
  cupDepositCents: 100,
  lendsCups: true,
  menu: [lemonade, pancake],
}

const openVillageFair: EventView = { ...preparedVillageFair, status: 'OPEN' }

function confirmationOrNull() {
  return screen.queryByRole('group', { name: 'Ouvrir la buvette ?' })
}

function openTheStandButtonOrNull() {
  return screen.queryByRole('button', { name: OPEN_THE_STAND })
}

async function findEventTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Village fair' })
}

describe('Opening the stand from the event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('for an event in preparation', () => {
    it('offers "Ouvrir la buvette" when the API offers to open the stand', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      renderAppAt(eventPage)

      expect(await screen.findByRole('button', { name: OPEN_THE_STAND })).toBeEnabled()
    })

    it('hides "Ouvrir la buvette" when the API does not offer to open the stand', async () => {
      server.use(...eventWithMenu(preparedVillageFair, { unavailable: ['openTheStand'] }))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(openTheStandButtonOrNull()).not.toBeInTheDocument()
    })

    it('says "Ajoutez au moins un article pour ouvrir la buvette." when the menu is empty', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      expect(await screen.findByText(ADD_AN_ITEM_FIRST)).toBeInTheDocument()
      expect(openTheStandButtonOrNull()).not.toBeInTheDocument()
    })

    it('does not say "Ajoutez au moins un article…" when the API offers to open the stand', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      renderAppAt(eventPage)

      await screen.findByRole('button', { name: OPEN_THE_STAND })

      expect(screen.queryByText(ADD_AN_ITEM_FIRST)).not.toBeInTheDocument()
    })

    it('shows no share panel', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(screen.queryByRole('region', { name: SHARE_TITLE })).not.toBeInTheDocument()
    })
  })

  describe('confirmation', () => {
    it('asks in place whether to open the stand, warning that prices, cup deposit and card payment will be frozen', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      const confirmation = await askToOpenTheStand(user)

      expect(
        within(confirmation).getByText(
          'Les prix, la consigne et le paiement par carte bancaire ne pourront plus être modifiés.',
        ),
      ).toBeInTheDocument()
      expect(within(confirmation).getByRole('button', { name: 'Ouvrir' })).toBeEnabled()
      expect(within(confirmation).getByRole('button', { name: 'Annuler' })).toBeEnabled()
    })

    it('sends nothing to the API while asking for confirmation', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await askToOpenTheStand(user)

      expect(requestsTo('POST', openingHref)).toHaveLength(0)
    })

    it('puts the focus on "Annuler" when asking for confirmation', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      const confirmation = await askToOpenTheStand(user)

      await waitFor(() => expect(within(confirmation).getByRole('button', { name: 'Annuler' })).toHaveFocus())
    })

    it('cancels without calling the API and keeps the event in preparation', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)
      const confirmation = await askToOpenTheStand(user)

      await user.click(within(confirmation).getByRole('button', { name: 'Annuler' }))

      expect(confirmationOrNull()).not.toBeInTheDocument()
      expect(screen.getByText('En préparation')).toBeInTheDocument()
      expect(requestsTo('POST', openingHref)).toHaveLength(0)
    })

    it('puts the focus back on "Ouvrir la buvette" after cancelling', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)
      const confirmation = await askToOpenTheStand(user)

      await user.click(within(confirmation).getByRole('button', { name: 'Annuler' }))

      await waitFor(() => expect(openTheStandButton()).toHaveFocus())
    })
  })

  describe('once confirmed', () => {
    it('opens the stand by following the openTheStand link of the event, without a body', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      await waitFor(() => expect(requestsTo('POST', openingHref)).toHaveLength(1))
      expect(await lastRequestTo('POST', openingHref).text()).toBe('')
    })

    it('reads the event again through its self link once the stand is open', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      await screen.findByText('Ouverte')
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('shows the event as "Ouverte"', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      expect(await screen.findByText('Ouverte')).toBeInTheDocument()
      expect(screen.queryByText('En préparation')).not.toBeInTheDocument()
    })

    it('announces "La buvette est ouverte."', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      const message = await screen.findByText(STAND_OPEN)
      expect(message.closest('[role="status"]')).not.toBeNull()
    })

    it('puts the focus on "Partager la caisse aux bénévoles"', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      const share = await findShareSection()
      await waitFor(() => expect(within(share).getByRole('heading', { level: 2, name: SHARE_TITLE })).toHaveFocus())
    })

    it('no longer offers "Ouvrir la buvette" nor the confirmation', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      await screen.findByText('Ouverte')
      expect(openTheStandButtonOrNull()).not.toBeInTheDocument()
      expect(confirmationOrNull()).not.toBeInTheDocument()
    })

    it('keeps the menu and the cup deposit as they were prepared', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      await screen.findByText('Ouverte')
      const [first, second] = menuItems()
      expect(menuItems()).toHaveLength(2)
      expect(first).toHaveTextContent('Lemonade 25 cl')
      expect(first).toHaveTextContent(/2,00\s€/)
      expect(second).toHaveTextContent('Pancake')
      expect(second).toHaveTextContent(/2,50\s€/)
      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
    })

    it('disables the confirm button, labelled "Ouverture…", while the stand is being opened', async () => {
      server.use(standOpeningPending(), ...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      expect(await within(standOpeningConfirmation()).findByRole('button', { name: 'Ouverture…' })).toBeDisabled()
    })
  })

  describe('for an open event', () => {
    beforeEach(() => server.use(...eventFound(openVillageFair)))

    it('shows that the stand is open', async () => {
      renderAppAt(eventPage)

      expect(await screen.findByText('Ouverte')).toBeInTheDocument()
    })

    it('shows its menu and its cup deposit', async () => {
      renderAppAt(eventPage)

      await findMenuRegion()
      expect(menuItems()).toHaveLength(2)
      expect(menuItems()[0]).toHaveTextContent('Lemonade 25 cl')
      expect(menuItems()[1]).toHaveTextContent('Pancake')
      expect(await findCupDepositLine('1,00 €')).toBeInTheDocument()
    })

    it('offers neither "Ajouter un article", "Modifier" nor "Retirer"', async () => {
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(within(menu).queryByRole('form', { name: 'Ajouter un article' })).not.toBeInTheDocument()
      expect(within(menu).queryByRole('button', { name: /^Modifier/ })).not.toBeInTheDocument()
      expect(within(menu).queryByRole('button', { name: /^Retirer/ })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Modifier la consigne gobelet' })).not.toBeInTheDocument()
    })

    it('says that the menu can no longer change', async () => {
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(within(menu).getByText(SETTINGS_FROZEN)).toBeInTheDocument()
    })

    it('neither offers to open the stand nor asks to add an item first', async () => {
      renderAppAt(eventPage)

      await findEventTitle()

      expect(openTheStandButtonOrNull()).not.toBeInTheDocument()
      expect(screen.queryByText(ADD_AN_ITEM_FIRST)).not.toBeInTheDocument()
    })
  })

  describe('refusals', () => {
    it('shows the stand as it is now when it was already opened from another tab', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standOpeningRefused('EVENT_NOT_IN_PREPARATION'), ...eventFound(openVillageFair))

      await openTheStand(user)

      expect(await screen.findByRole('alert')).toHaveTextContent(NOT_IN_PREPARATION)
      expect(await screen.findByText('Ouverte')).toBeInTheDocument()
      expect(confirmationOrNull()).not.toBeInTheDocument()
      expect(await findShareSection()).toBeInTheDocument()
    })

    it('asks to add an item first when the menu was emptied meanwhile, and shows the event read again', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standOpeningRefused('EMPTY_MENU'), ...eventFound(villageFair))

      await openTheStand(user)

      expect(await screen.findByRole('alert')).toHaveTextContent(ADD_AN_ITEM_FIRST)
      await waitFor(() => expect(openTheStandButtonOrNull()).not.toBeInTheDocument())
      expect(confirmationOrNull()).not.toBeInTheDocument()
      expect(screen.getByText('En préparation')).toBeInTheDocument()
      expect(within(menuRegion()).queryByRole('list', { name: 'Articles de la carte' })).not.toBeInTheDocument()
    })

    it('shows the event as another organizer left it when it changed meanwhile', async () => {
      server.use(...eventWithMenu({ ...preparedVillageFair, menu: [lemonade] }))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standOpeningRefused('EVENT_CHANGED_MEANWHILE'), ...eventFound(preparedVillageFair))

      await openTheStand(user)

      expect(await screen.findByRole('alert')).toHaveTextContent(EVENT_CHANGED_MEANWHILE)
      await waitFor(() => expect(menuItems()).toHaveLength(2))
      expect(menuItems()[1]).toHaveTextContent('Pancake')
      expect(confirmationOrNull()).not.toBeInTheDocument()
      expect(screen.getByText('En préparation')).toBeInTheDocument()
    })

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standOpeningRefused('EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

      await openTheStand(user)

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it('keeps the confirmation open with "Impossible de joindre le serveur. Réessayez." when the server is unreachable', async () => {
      server.use(standOpeningNetworkError(), ...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      expect(await within(standOpeningConfirmation()).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
      expect(screen.getByText('En préparation')).toBeInTheDocument()
    })

    it('treats an unexpected answer as an unreachable server', async () => {
      server.use(standOpeningServerError(), ...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      expect(await within(standOpeningConfirmation()).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(standOpeningUnauthorizedOnce(), ...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)

      await openTheStand(user)

      // The event page always holds an empty live region (role status): wait for the login page first.
      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })

    it('comes back to the event, still in preparation, after logging in again', async () => {
      server.use(standOpeningUnauthorizedOnce(), ...eventWithMenu(preparedVillageFair))
      const { user } = renderAppAt(eventPage)
      await openTheStand(user)
      await screen.findByRole('heading', { name: 'Connexion organisateur' })

      await signIn(user)

      expect(await findEventTitle()).toBeInTheDocument()
      expect(currentPath()).toBe(eventPage)
      expect(screen.getByText('En préparation')).toBeInTheDocument()
      expect(openTheStandButton()).toBeInTheDocument()
    })
  })
})
