import { screen, waitFor, within } from '@testing-library/react'
import {
  christmasMarketStand,
  COFFEE_ID,
  copyAStandSetupHref,
  eventFound,
  eventLoadFailsOnce,
  eventNotFound,
  eventSelfHref,
  eventWithMenu,
  menuItem,
  organizerSession,
  schoolFair2026,
  standSetupCopyFailsOnce,
  standSetupCopyPending,
  standSetupCopyRefused,
  standSetupCopyUnauthorizedOnce,
  standSetupToCopyOf,
  storedSessionToken,
  villageFair,
  villageFairOpen,
  type EventView,
} from '../test/organizerApi'
import {
  CHOOSE_A_STAND_SETUP,
  chooseAStandSetup,
  copyAStandSetup,
  descriptionListPairs,
  findCupDepositLine,
  findMenuRegion,
  findPaymentTerminalLine,
  findStandSetupRegion,
  menuItems,
  OPEN_THE_STAND,
  paymentTerminalLine,
  queryStandSetupRegion,
  reviewAStandSetup,
  signIn,
  STAND_SETUPS_TO_COPY,
  standSetupRecapTitle,
  waitForStandSetupDialogToClose,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const copyFromSchoolFairHref = copyAStandSetupHref(villageFair.id, schoolFair2026.id)

const COPIED = 'Carte et réglages de « School fair 2026 » repris.'
const NOTHING_LEFT_CHOOSE_AGAIN = "« School fair 2026 » n'a plus d'article à reprendre. Choisissez un autre événement."
const NOTHING_LEFT = "« School fair 2026 » n'a plus d'article à reprendre."
const MENU_NOT_EMPTY = "La carte n'est plus vide : un article y a été ajouté entre-temps."
const SETTINGS_FROZEN =
  'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'
const EVENT_CHANGED_MEANWHILE = "L'événement a été modifié entre-temps. Vérifiez-le puis recommencez."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const RELOAD_FAILED = "Impossible de recharger l'événement. Rechargez la page."

// An event of the association that can no longer be read when its stand setup is copied.
const bingo: EventView = {
  ...christmasMarketStand,
  id: '2b3c4d5e-0003-4b6c-9d0e-1f2a3b4c5d6e',
  name: 'Loto',
}

const offering = (...sources: EventView[]): EventView => ({
  ...villageFair,
  standSetupsToCopy: sources.map(standSetupToCopyOf),
})

function withTheOtherEvents() {
  return eventWithMenu(villageFair, {
    copiesFrom: [christmasMarketStand, schoolFair2026],
  })
}

async function findEventTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Village fair' })
}

function entriesOf(dialog: HTMLElement) {
  return within(within(dialog).getByRole('list', { name: 'Événements à reprendre' })).getAllByRole('listitem')
}

function buttonOf(dialog: HTMLElement, name: string) {
  return within(dialog).getByRole('button', { name })
}

describe('Copying the stand setup of another event', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('only an event in preparation whose menu is empty offers it', () => {
    it('shows the « Reprendre la carte et les réglages d’un événement » region between the event information and the payment terminal line', async () => {
      server.use(...withTheOtherEvents())
      renderAppAt(eventPage)

      const region = await findStandSetupRegion()

      expect(within(region).getByRole('button', { name: CHOOSE_A_STAND_SETUP })).toBeEnabled()
      const accessCode = screen.getByText(villageFair.volunteerAccessCode)
      expect(accessCode.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(
        region.compareDocumentPosition(paymentTerminalLine('accepté')) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    })

    it('shows no such region when the event offers no stand setup to copy', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(queryStandSetupRegion()).not.toBeInTheDocument()
    })

    it('shows no such region when the menu holds an item', async () => {
      server.use(
        ...eventWithMenu(
          { ...villageFair, menu: [menuItem()] },
          { copiesFrom: [christmasMarketStand, schoolFair2026] },
        ),
      )
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(queryStandSetupRegion()).not.toBeInTheDocument()
    })

    it('shows no such region on an open event', async () => {
      server.use(
        ...eventFound({
          ...villageFairOpen,
          standSetupsToCopy: [standSetupToCopyOf(schoolFair2026)],
        }),
      )
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(queryStandSetupRegion()).not.toBeInTheDocument()
    })
  })

  describe('choosing the event to copy', () => {
    it('lists the events in the order the API gives them, each with its date, its number of items, its cup deposit and its payment terminal', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      const dialog = await chooseAStandSetup(user)

      const [christmas, school, ...others] = entriesOf(dialog)
      expect(others).toEqual([])
      expect(within(christmas).getByRole('button', { name: 'Christmas market' })).toHaveAccessibleDescription(
        'samedi 19 décembre 2026, 1 article · consigne gobelet : aucune, carte bancaire acceptée',
      )
      expect(within(school).getByRole('button', { name: 'School fair 2026' })).toHaveAccessibleDescription(
        /^samedi 13 juin 2026, 2 articles · consigne gobelet : 2,00\s€, carte bancaire non acceptée$/,
      )
    })

    it('sends nothing to the API while choosing nor while reviewing', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await reviewAStandSetup(user, 'School fair 2026')

      expect(requestsTo('POST', copyFromSchoolFairHref)).toHaveLength(0)
    })

    it('closes the dialog on « Annuler » and puts the focus back on « Choisir un événement »', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      const dialog = await chooseAStandSetup(user)

      await user.click(buttonOf(dialog, 'Annuler'))

      await waitForStandSetupDialogToClose()
      await waitFor(() => expect(screen.getByRole('button', { name: CHOOSE_A_STAND_SETUP })).toHaveFocus())
    })
  })

  describe('reviewing what the copy changes', () => {
    it('asks « Reprendre « School fair 2026 » ? » with « 2 articles », « 2,00 € au lieu de : aucune » and « non accepté au lieu de : accepté »', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      const dialog = await reviewAStandSetup(user, 'School fair 2026')

      expect(within(dialog).getByText('« Village fair » prendra :')).toBeInTheDocument()
      expect(descriptionListPairs(dialog)).toEqual([
        ['Carte', '2 articles'],
        ['Consigne gobelet', '2,00 € au lieu de : aucune'],
        ['Paiement par carte bancaire', 'non accepté au lieu de : accepté'],
      ])
    })

    it('shows « aucune, comme maintenant » and « accepté, comme maintenant » for settings the copy leaves as they are', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      const dialog = await reviewAStandSetup(user, 'Christmas market')

      expect(descriptionListPairs(dialog)).toEqual([
        ['Carte', '1 article'],
        ['Consigne gobelet', 'aucune, comme maintenant'],
        ['Paiement par carte bancaire', 'accepté, comme maintenant'],
      ])
    })

    it('goes back to the list from « Choisir un autre événement »', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      const dialog = await reviewAStandSetup(user, 'School fair 2026')

      await user.click(buttonOf(dialog, 'Choisir un autre événement'))

      const list = await screen.findByRole('dialog', {
        name: STAND_SETUPS_TO_COPY,
      })
      expect(entriesOf(list)).toHaveLength(2)
    })
  })

  describe('once confirmed', () => {
    it('follows the copyAStandSetup link of the chosen event with its method, without a body', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'School fair 2026')

      await waitFor(() => expect(requestsTo('POST', copyFromSchoolFairHref)).toHaveLength(1))
      expect(await lastRequestTo('POST', copyFromSchoolFairHref).text()).toBe('')
    })

    it('reads the event again through its self link once copied', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'School fair 2026')

      await screen.findByText(COPIED)
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
    })

    it('shows the copied menu, « Consigne gobelet : 2,00 € » and « Paiement par carte bancaire : non accepté »', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'School fair 2026')

      expect(await findCupDepositLine('2,00 €')).toBeInTheDocument()
      expect(await findPaymentTerminalLine('non accepté')).toBeInTheDocument()
      const [lemonade, crepe, ...others] = menuItems()
      expect(others).toEqual([])
      expect(lemonade).toHaveTextContent('Lemonade 25 cl')
      expect(lemonade).toHaveTextContent(/2,00\s€/)
      expect(crepe).toHaveTextContent('Crêpe')
      expect(crepe).toHaveTextContent(/2,50\s€/)
    })

    it('shows « Consigne gobelet : aucune » once a stand that lends no cups is copied', async () => {
      server.use(
        ...eventWithMenu(
          { ...villageFair, lendsCups: true, cupDepositCents: 100 },
          { copiesFrom: [christmasMarketStand, schoolFair2026] },
        ),
      )
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'Christmas market')

      expect(await findCupDepositLine('aucune')).toBeInTheDocument()
    })

    it('announces « Carte et réglages de « School fair 2026 » repris. » and puts the focus on the name of the event', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'School fair 2026')

      const message = await screen.findByText(COPIED)
      expect(message.closest('[role="status"]')).not.toBeNull()
      await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Village fair' })).toHaveFocus())
    })

    it('no longer shows the region and offers « Ouvrir la buvette » once copied', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'School fair 2026')

      await screen.findByText(COPIED)
      await waitForStandSetupDialogToClose()
      expect(queryStandSetupRegion()).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: OPEN_THE_STAND })).toBeEnabled()
    })

    it('reads « Reprise… » with every button inactive, and keeps the dialog on « Escape », while copying', async () => {
      server.use(standSetupCopyPending(), ...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      const dialog = await copyAStandSetup(user, 'School fair 2026')

      expect(await within(dialog).findByRole('button', { name: 'Reprise…' })).toBeDisabled()
      expect(buttonOf(dialog, 'Choisir un autre événement')).toBeDisabled()
      expect(buttonOf(dialog, 'Annuler')).toBeDisabled()
      await user.keyboard('{Escape}')
      expect(
        screen.getByRole('dialog', {
          name: standSetupRecapTitle('School fair 2026'),
        }),
      ).toBeInTheDocument()
    })
  })

  describe('refusals', () => {
    it('keeps the dialog on the list read again, without the emptied event, saying it has no item left to copy', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standSetupCopyRefused('NOTHING_TO_COPY'), ...eventFound(offering(christmasMarketStand)))

      await copyAStandSetup(user, 'School fair 2026')

      const list = await screen.findByRole('dialog', {
        name: STAND_SETUPS_TO_COPY,
      })
      expect(await within(list).findByRole('alert')).toHaveTextContent(NOTHING_LEFT_CHOOSE_AGAIN)
      const [christmas, ...others] = entriesOf(list)
      expect(others).toEqual([])
      expect(christmas).toHaveTextContent('Christmas market')
    })

    it('closes the dialog and says the event has no item left to copy when nothing else can be copied', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standSetupCopyRefused('NOTHING_TO_COPY'), ...eventFound(villageFair))

      await copyAStandSetup(user, 'School fair 2026')

      expect(await screen.findByRole('alert')).toHaveTextContent(NOTHING_LEFT)
      await waitForStandSetupDialogToClose()
      expect(queryStandSetupRegion()).not.toBeInTheDocument()
    })

    it('closes the dialog, says an item was added meanwhile and shows the menu read again', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(
        standSetupCopyRefused('MENU_NOT_EMPTY'),
        ...eventFound({
          ...villageFair,
          menu: [menuItem({ id: COFFEE_ID, name: 'Coffee', priceCents: 150 })],
        }),
      )

      await copyAStandSetup(user, 'School fair 2026')

      expect(await screen.findByRole('alert')).toHaveTextContent(MENU_NOT_EMPTY)
      await waitForStandSetupDialogToClose()
      const [coffee, ...others] = menuItems()
      expect(others).toEqual([])
      expect(coffee).toHaveTextContent('Coffee')
    })

    it('says the settings can no longer change and shows « Ouverte » when the stand opened meanwhile', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standSetupCopyRefused('EVENT_NOT_IN_PREPARATION'), ...eventFound(villageFairOpen))

      await copyAStandSetup(user, 'School fair 2026')

      expect(await screen.findByRole('alert')).toHaveTextContent(SETTINGS_FROZEN)
      expect(await screen.findByText('Ouverte')).toBeInTheDocument()
      await waitForStandSetupDialogToClose()
      expect(queryStandSetupRegion()).not.toBeInTheDocument()
    })

    it('says the event changed meanwhile, shows it read again and still offers to copy', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standSetupCopyRefused('EVENT_CHANGED_MEANWHILE'))

      await copyAStandSetup(user, 'School fair 2026')

      expect(await screen.findByRole('alert')).toHaveTextContent(EVENT_CHANGED_MEANWHILE)
      await waitForStandSetupDialogToClose()
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
      expect(await findStandSetupRegion()).toBeInTheDocument()
    })

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(standSetupCopyRefused('EVENT_NOT_FOUND'), ...eventNotFound(villageFair.id))

      await copyAStandSetup(user, 'School fair 2026')

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Événement introuvable',
        }),
      ).toBeInTheDocument()
    })

    it('keeps the dialog on the list with « « Loto » est introuvable. Choisissez un autre événement. » when the event copied from is not found', async () => {
      server.use(...eventWithMenu(offering(bingo, christmasMarketStand)))
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'Loto')

      const list = await screen.findByRole('dialog', {
        name: STAND_SETUPS_TO_COPY,
      })
      expect(await within(list).findByRole('alert')).toHaveTextContent(
        '« Loto » est introuvable. Choisissez un autre événement.',
      )
    })

    it.each([
      ['the server cannot be reached', standSetupCopyFailsOnce('networkError')],
      ['the server answers something unexpected', standSetupCopyFailsOnce('serverError')],
    ])(
      'keeps the recap with « Impossible de joindre le serveur. Réessayez. » when %s, then copies on a second try',
      async (_, failure) => {
        server.use(failure, ...withTheOtherEvents())
        const { user } = renderAppAt(eventPage)

        const dialog = await copyAStandSetup(user, 'School fair 2026')

        expect(await within(dialog).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
        expect(
          screen.getByRole('dialog', {
            name: standSetupRecapTitle('School fair 2026'),
          }),
        ).toBeInTheDocument()

        await user.click(buttonOf(dialog, 'Reprendre'))

        expect(await screen.findByText(COPIED)).toBeInTheDocument()
        expect(requestsTo('POST', copyFromSchoolFairHref)).toHaveLength(2)
      },
    )

    it('sends the organizer to the login page when the session expired, and comes back to the event after logging in again', async () => {
      server.use(standSetupCopyUnauthorizedOnce(), ...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)

      await copyAStandSetup(user, 'School fair 2026')

      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()

      await signIn(user)

      expect(await findEventTitle()).toBeInTheDocument()
      expect(currentPath()).toBe(eventPage)
      expect(await findStandSetupRegion()).toBeInTheDocument()
    })

    it('asks to reload the page, without announcing the copy, when the event cannot be read again', async () => {
      server.use(...withTheOtherEvents())
      const { user } = renderAppAt(eventPage)
      await findEventTitle()
      server.use(...eventLoadFailsOnce(villageFair.id))

      await copyAStandSetup(user, 'School fair 2026')

      expect(await screen.findByRole('alert')).toHaveTextContent(RELOAD_FAILED)
      expect(screen.queryByText(COPIED)).not.toBeInTheDocument()
    })
  })
})
