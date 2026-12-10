import { screen, waitFor, within } from '@testing-library/react'
import {
  bingoNight,
  christmasMarket,
  eventFound,
  eventSelfHref,
  eventsListed,
  eventsListFailsOnce,
  eventsListPending,
  eventsListUnauthorizedOnce,
  fleaMarket,
  MY_EVENTS_RESOURCE,
  organizerSession,
  summerFete,
  villageFair,
  villageFairSummary,
} from '../test/organizerApi'
import { eventLink, findEventRows, findMyEventsTitle, MY_EVENTS_PAGE, signIn } from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { requestsTo, server } from '../test/server'

const listedInApiOrder = [christmasMarket, fleaMarket, bingoNight, villageFairSummary, summerFete]

describe('My events page', () => {
  describe('for a signed-in organizer', () => {
    beforeEach(() => server.use(...organizerSession({ signedIn: true })))

    it('is titled "Mes événements"', async () => {
      server.use(eventsListed(listedInApiOrder))

      renderAppAt(MY_EVENTS_PAGE)

      expect(await findMyEventsTitle()).toBeInTheDocument()
    })

    it('names the browser tab "Mes événements – Caisse buvette"', async () => {
      server.use(eventsListed(listedInApiOrder))

      renderAppAt(MY_EVENTS_PAGE)

      await waitFor(() => expect(document.title).toBe('Mes événements – Caisse buvette'))
    })

    it('lists the events in the order the API sorted them', async () => {
      server.use(eventsListed(listedInApiOrder))

      renderAppAt(MY_EVENTS_PAGE)

      const rows = await findEventRows()
      const names = listedInApiOrder.map((event) => event.name)
      expect(rows).toHaveLength(names.length)
      rows.forEach((row, index) =>
        expect(within(row).getByRole('link')).toHaveAccessibleName(new RegExp(`^${names[index]}`)),
      )
    })

    it('shows each event with its name, its full date and its status', async () => {
      server.use(eventsListed([villageFairSummary]))

      renderAppAt(MY_EVENTS_PAGE)

      const [row] = await findEventRows()
      expect(within(row).getByText('Village fair')).toBeInTheDocument()
      expect(within(row).getByText('lundi 14 juin 2027')).toBeInTheDocument()
      expect(within(row).getByText('En préparation')).toBeInTheDocument()
    })

    it('shows "Ouverte" for an event whose stand is open', async () => {
      server.use(eventsListed([{ ...villageFairSummary, status: 'OPEN' }]))

      renderAppAt(MY_EVENTS_PAGE)

      const [row] = await findEventRows()
      expect(within(row).getByText('Ouverte')).toBeInTheDocument()
      expect(within(row).queryByText('En préparation')).not.toBeInTheDocument()
    })

    it('shows "Clôturée" for an event whose stand is closed', async () => {
      server.use(eventsListed([{ ...villageFairSummary, status: 'CLOSED' }]))

      renderAppAt(MY_EVENTS_PAGE)

      const [row] = await findEventRows()
      expect(within(row).getByText('Clôturée')).toBeInTheDocument()
      expect(within(row).queryByText('Ouverte')).not.toBeInTheDocument()
    })

    it('opens the event page when the organizer clicks an event', async () => {
      server.use(eventsListed(listedInApiOrder), ...eventFound(villageFair))
      const { user } = renderAppAt(MY_EVENTS_PAGE)
      await findEventRows()

      await user.click(eventLink('Village fair'))

      expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
      expect(currentPath()).toBe(`/admin/events/${villageFair.id}`)
    })

    it('loads the clicked event from the self link the list gave it', async () => {
      server.use(eventsListed(listedInApiOrder), ...eventFound(villageFair))
      const { user } = renderAppAt(MY_EVENTS_PAGE)
      await findEventRows()

      await user.click(eventLink('Village fair'))

      await screen.findByRole('heading', { level: 1, name: 'Village fair' })
      expect(requestsTo('GET', eventSelfHref(villageFair.id))).toHaveLength(1)
      expect(requestsTo('GET', `/api/events/${villageFair.id}`)).toHaveLength(0)
    })

    it('offers "Nouvel événement" when the API offers to prepare an event', async () => {
      server.use(eventsListed(listedInApiOrder, { offersToPrepareAnEvent: true }))

      renderAppAt(MY_EVENTS_PAGE)

      await findEventRows()
      expect(screen.getByRole('link', { name: 'Nouvel événement' })).toBeInTheDocument()
    })

    it('hides "Nouvel événement" when the API does not offer to prepare an event', async () => {
      server.use(eventsListed(listedInApiOrder, { offersToPrepareAnEvent: false }))

      renderAppAt(MY_EVENTS_PAGE)

      await findEventRows()
      expect(screen.queryByRole('link', { name: 'Nouvel événement' })).not.toBeInTheDocument()
    })

    it('opens the new event form from "Nouvel événement"', async () => {
      server.use(eventsListed(listedInApiOrder))
      const { user } = renderAppAt(MY_EVENTS_PAGE)

      await user.click(await screen.findByRole('link', { name: 'Nouvel événement' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/events/new')
    })

    describe('when the association has no event yet', () => {
      it('says "Aucun événement pour l\'instant."', async () => {
        server.use(eventsListed([]))

        renderAppAt(MY_EVENTS_PAGE)

        expect(await screen.findByText("Aucun événement pour l'instant.")).toBeInTheDocument()
        expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
      })

      it('opens the new event form from "Préparer un événement"', async () => {
        server.use(eventsListed([]))
        const { user } = renderAppAt(MY_EVENTS_PAGE)

        await user.click(await screen.findByRole('link', { name: 'Préparer un événement' }))

        expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
        expect(currentPath()).toBe('/admin/events/new')
      })

      it('offers "Préparer un événement" rather than "Nouvel événement"', async () => {
        server.use(eventsListed([]))

        renderAppAt(MY_EVENTS_PAGE)

        await screen.findByRole('link', { name: 'Préparer un événement' })
        expect(screen.queryByRole('link', { name: 'Nouvel événement' })).not.toBeInTheDocument()
      })

      it('does not offer "Préparer un événement" when the API does not offer to prepare an event', async () => {
        server.use(eventsListed([], { offersToPrepareAnEvent: false }))

        renderAppAt(MY_EVENTS_PAGE)

        await screen.findByText("Aucun événement pour l'instant.")
        expect(screen.queryByRole('link', { name: 'Préparer un événement' })).not.toBeInTheDocument()
      })
    })

    it('tells the organizer that the events are loading', async () => {
      server.use(eventsListPending())

      renderAppAt(MY_EVENTS_PAGE)

      expect(await screen.findByText('Chargement des événements…')).toHaveAttribute('role', 'status')
    })

    it.each(['serverError', 'networkError'] as const)(
      'shows "Impossible de joindre le serveur. Réessayez." on a %s',
      async (failure) => {
        server.use(eventsListFailsOnce(failure), eventsListed(listedInApiOrder))

        renderAppAt(MY_EVENTS_PAGE)

        expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur. Réessayez.')
      },
    )

    it('lists the events once "Réessayer" gets an answer', async () => {
      server.use(eventsListFailsOnce('serverError'), eventsListed(listedInApiOrder))
      const { user } = renderAppAt(MY_EVENTS_PAGE)

      await user.click(await screen.findByRole('button', { name: 'Réessayer' }))

      expect(await findEventRows()).toHaveLength(listedInApiOrder.length)
      expect(requestsTo('GET', MY_EVENTS_RESOURCE)).toHaveLength(2)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('sends the organizer to the login page when the session expired', async () => {
      server.use(eventsListUnauthorizedOnce(), eventsListed(listedInApiOrder))

      renderAppAt(MY_EVENTS_PAGE)

      expect(await screen.findByText('Votre session a expiré, reconnectez-vous')).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/login')
    })

    it('comes back to "Mes événements" after logging in again', async () => {
      server.use(eventsListUnauthorizedOnce(), eventsListed(listedInApiOrder))
      const { user } = renderAppAt(MY_EVENTS_PAGE)
      await screen.findByText('Votre session a expiré, reconnectez-vous')

      await signIn(user)

      expect(await findMyEventsTitle()).toBeInTheDocument()
      expect(currentPath()).toBe(MY_EVENTS_PAGE)
    })
  })

  describe('for a visitor who is not logged in', () => {
    beforeEach(() => server.use(...organizerSession({ signedIn: false }), eventsListed(listedInApiOrder)))

    it('sends the visitor to the login page without asking the API for the events', async () => {
      renderAppAt(MY_EVENTS_PAGE)

      expect(await screen.findByRole('heading', { level: 1, name: 'Connexion organisateur' })).toBeInTheDocument()
      expect(currentPath()).toBe('/admin/login')
      expect(requestsTo('GET', MY_EVENTS_RESOURCE)).toHaveLength(0)
    })

    it('shows "Mes événements" once the visitor has logged in', async () => {
      const { user } = renderAppAt(MY_EVENTS_PAGE)

      await signIn(user)

      expect(await findEventRows()).toHaveLength(listedInApiOrder.length)
      expect(currentPath()).toBe(MY_EVENTS_PAGE)
    })
  })
})
