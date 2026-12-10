import { screen, waitFor, within } from '@testing-library/react'
import {
  closeTheStandHref,
  eventFound,
  eventNotFound,
  eventSelfHref,
  eventWithMenu,
  LEMONADE_ID,
  menuItem,
  organizerSession,
  PANCAKE_ID,
  standClosingFailsOnce,
  standClosingPending,
  standClosingRefused,
  standClosingUnauthorizedOnce,
  storedSessionToken,
  villageFair,
  villageFairClosed,
  villageFairOpen,
  type EventView,
} from '../test/organizerApi'
import {
  askToCloseTheStand,
  CLOSE_THE_STAND,
  closeTheStand,
  closeTheStandButton,
  findMenuRegion,
  keepTheStandOpen,
  menuItems,
  OPEN_THE_STAND,
  queryCloseTheStandButton,
  SHARE_TITLE,
  signIn,
  standClosingDialog,
  waitForStandClosingDialogToClose,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const closingHref = closeTheStandHref(villageFair.id)

const WARNING =
  "Plus aucune vente ne pourra être enregistrée et les bénévoles n'auront plus accès à la caisse. La clôture est définitive."
const KEEP_THE_STAND_OPEN = 'Garder la buvette ouverte'
const STAND_CLOSED = 'La buvette est clôturée.'
const ALREADY_CLOSED = 'La buvette est déjà clôturée : la page montre son état actuel.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const CLOSED_AT = 'Clôturée le 13/06/2027 à 23:10'
const SETTINGS_FROZEN = 'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'

const preparedVillageFair: EventView = {
  ...villageFair,
  menu: [menuItem({ id: LEMONADE_ID }), menuItem({ id: PANCAKE_ID, name: 'Crêpe', category: 'FOOD', priceCents: 250 })],
}

async function findEventTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Village fair' })
}

function keepButtonOf(dialog: HTMLElement) {
  return within(dialog).getByRole('button', { name: KEEP_THE_STAND_OPEN })
}

describe('Closing the stand from the event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('only an event whose stand is open offers to close it', () => {
    it('offers « Clôturer la buvette » on an open event', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      renderAppAt(eventPage)

      expect(await screen.findByRole('button', { name: CLOSE_THE_STAND })).toBeEnabled()
    })

    it('hides « Clôturer la buvette » when the open event gives no closeTheStand link', async () => {
      server.use(...eventWithMenu(villageFairOpen, { unavailable: ['closeTheStand'] }))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(queryCloseTheStandButton()).not.toBeInTheDocument()
    })

    it('offers no « Clôturer la buvette » on an event in preparation', async () => {
      server.use(...eventWithMenu(preparedVillageFair))
      renderAppAt(eventPage)

      await screen.findByRole('button', { name: OPEN_THE_STAND })

      expect(queryCloseTheStandButton()).not.toBeInTheDocument()
    })
  })

  describe('the stand closes only once the organizer confirms', () => {
    it('asks « Clôturer la buvette ? » in a dialog, with the warning that closing is final', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      const dialog = await askToCloseTheStand(user)

      expect(within(dialog).getByText(WARNING)).toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: CLOSE_THE_STAND })).toBeEnabled()
      expect(keepButtonOf(dialog)).toBeEnabled()
    })

    it('sends nothing to the API while asking', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await askToCloseTheStand(user)

      expect(requestsTo('POST', closingHref)).toHaveLength(0)
    })

    it('puts the focus on « Garder la buvette ouverte » when asking', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      const dialog = await askToCloseTheStand(user)

      await waitFor(() => expect(keepButtonOf(dialog)).toHaveFocus())
    })

    it('closes the dialog without calling the API and still shows « Ouverte » with « Garder la buvette ouverte »', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await keepTheStandOpen(user)

      await waitForStandClosingDialogToClose()
      expect(screen.getByText('Ouverte')).toBeInTheDocument()
      expect(requestsTo('POST', closingHref)).toHaveLength(0)
    })

    it('puts the focus back on « Clôturer la buvette » once the stand is kept open', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await keepTheStandOpen(user)

      await waitForStandClosingDialogToClose()
      await waitFor(() => expect(closeTheStandButton()).toHaveFocus())
    })
  })

  describe('once confirmed', () => {
    it('follows the closeTheStand link of the event, without a body', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      await waitFor(() => expect(requestsTo('POST', closingHref)).toHaveLength(1))
      expect(await lastRequestTo('POST', closingHref).text()).toBe('')
    })

    it('reads the event again through its self link once the stand is closed', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      await screen.findByText('Clôturée')
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('shows « Clôturée » and keeps the menu as it was served', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      expect(await screen.findByText('Clôturée')).toBeInTheDocument()
      expect(screen.queryByText('Ouverte')).not.toBeInTheDocument()
      const [lemonade, crepe, ...others] = menuItems()
      expect(others).toEqual([])
      expect(lemonade).toHaveTextContent('Lemonade 25 cl')
      expect(lemonade).toHaveTextContent(/2,00\s€/)
      expect(crepe).toHaveTextContent('Crêpe')
      expect(crepe).toHaveTextContent(/2,50\s€/)
    })

    it('announces « La buvette est clôturée. »', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      const message = await screen.findByText(STAND_CLOSED)
      expect(message.closest('[role="status"]')).not.toBeNull()
    })

    it('puts the focus on the name of the event once the stand is closed', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      await screen.findByText(STAND_CLOSED)
      await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Village fair' })).toHaveFocus())
    })

    it('reads « Clôturée le 13/06/2027 à 23:10 », the time the back closed the stand at', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      expect(await screen.findByText(CLOSED_AT)).toBeInTheDocument()
    })

    it('no longer shows the dialog nor « Clôturer la buvette » once the stand is closed', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      await screen.findByText(STAND_CLOSED)
      await waitForStandClosingDialogToClose()
      expect(queryCloseTheStandButton()).not.toBeInTheDocument()
    })

    it('reads « Clôture… » with both buttons inactive while the stand is being closed', async () => {
      server.use(standClosingPending(), ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      const dialog = await closeTheStand(user)

      expect(await within(dialog).findByRole('button', { name: 'Clôture…' })).toBeDisabled()
      expect(keepButtonOf(dialog)).toBeDisabled()
    })

    it('keeps the dialog when « Escape » is pressed while the stand is being closed', async () => {
      server.use(standClosingPending(), ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)
      const dialog = await closeTheStand(user)
      await within(dialog).findByRole('button', { name: 'Clôture…' })

      await user.keyboard('{Escape}')

      expect(standClosingDialog()).toBeInTheDocument()
    })
  })

  describe('a closed event', () => {
    beforeEach(() => server.use(...eventFound(villageFairClosed)))

    it('shows « Clôturée » with the time its stand was closed at', async () => {
      renderAppAt(eventPage)

      expect(await screen.findByText(CLOSED_AT)).toBeInTheDocument()
      expect(screen.getByText('Clôturée')).toBeInTheDocument()
    })

    it('only offers its report: neither « Ouvrir la buvette » nor « Clôturer la buvette », but « Bilan »', async () => {
      renderAppAt(eventPage)

      await findEventTitle()

      expect(screen.queryByRole('button', { name: OPEN_THE_STAND })).not.toBeInTheDocument()
      expect(queryCloseTheStandButton()).not.toBeInTheDocument()
      expect(await screen.findByRole('link', { name: 'Bilan' })).toBeInTheDocument()
    })

    it('no longer shares its cash register', async () => {
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(screen.queryByRole('region', { name: SHARE_TITLE })).not.toBeInTheDocument()
    })

    it('shows its menu without any change to make, and without « La buvette est ouverte : … »', async () => {
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(menuItems()).toHaveLength(2)
      expect(within(menu).queryByRole('form', { name: 'Ajouter un article' })).not.toBeInTheDocument()
      expect(within(menu).queryByRole('button', { name: /^Modifier/ })).not.toBeInTheDocument()
      expect(within(menu).queryByRole('button', { name: /^Retirer/ })).not.toBeInTheDocument()
      expect(within(menu).queryByText(SETTINGS_FROZEN)).not.toBeInTheDocument()
    })
  })

  describe('refusals', () => {
    it('shows the stand as it is now when it was already closed from another tab', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standClosingRefused('STAND_CLOSED'), ...eventFound(villageFairClosed))

      await closeTheStand(user)

      expect(await screen.findByRole('alert')).toHaveTextContent(ALREADY_CLOSED)
      expect(await screen.findByText(CLOSED_AT)).toBeInTheDocument()
      await waitForStandClosingDialogToClose()
      expect(queryCloseTheStandButton()).not.toBeInTheDocument()
    })

    it('says the event changed meanwhile and shows it read again', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standClosingRefused('EVENT_CHANGED_MEANWHILE'))

      await closeTheStand(user)

      expect(await screen.findByRole('alert')).toHaveTextContent(EVENT_CHANGED_MEANWHILE)
      await waitForStandClosingDialogToClose()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
      expect(screen.getByText('Ouverte')).toBeInTheDocument()
    })

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standClosingRefused('EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

      await closeTheStand(user)

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
    })

    it.each([
      ['the server cannot be reached', standClosingFailsOnce('networkError')],
      ['the server answers something unexpected', standClosingFailsOnce('serverError')],
      ['the API answers that the stand is not open', standClosingRefused('EVENT_NOT_OPEN')],
    ])('keeps the dialog with « Impossible de joindre le serveur. Réessayez. » when %s', async (_, failure) => {
      server.use(failure, ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      const dialog = await closeTheStand(user)

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
      expect(standClosingDialog()).toBeInTheDocument()
    })

    it('puts the focus back on « Garder la buvette ouverte » when the server cannot be reached', async () => {
      server.use(standClosingFailsOnce('networkError'), ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      const dialog = await closeTheStand(user)

      await within(dialog).findByRole('alert')
      await waitFor(() => expect(keepButtonOf(dialog)).toHaveFocus())
    })

    it('closes the stand when « Clôturer la buvette » is tried again once the server answers', async () => {
      server.use(standClosingFailsOnce('networkError'), ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)
      const dialog = await closeTheStand(user)
      await within(dialog).findByRole('alert')

      await user.click(within(dialog).getByRole('button', { name: CLOSE_THE_STAND }))

      expect(await screen.findByText(CLOSED_AT)).toBeInTheDocument()
      expect(requestsTo('POST', closingHref)).toHaveLength(2)
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(standClosingUnauthorizedOnce(), ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)

      await closeTheStand(user)

      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByText('Votre session a expiré, reconnectez-vous')).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })

    it('comes back to the event, still open, after logging in again', async () => {
      server.use(standClosingUnauthorizedOnce(), ...eventWithMenu(villageFairOpen))
      const { user } = renderAppAt(eventPage)
      await closeTheStand(user)
      await screen.findByRole('heading', { name: 'Connexion organisateur' })

      await signIn(user)

      expect(await findEventTitle()).toBeInTheDocument()
      expect(currentPath()).toBe(eventPage)
      expect(screen.getByText('Ouverte')).toBeInTheDocument()
      expect(await screen.findByRole('button', { name: CLOSE_THE_STAND })).toBeEnabled()
    })
  })
})
