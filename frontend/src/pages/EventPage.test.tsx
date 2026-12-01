import { screen, waitFor, within } from '@testing-library/react'
import {
  eventFound,
  eventLoadFailsOnce,
  eventLoadPending,
  eventNotFound,
  organizerSession,
  villageFair,
} from '../test/organizerApi'
import { descriptionListPairs } from '../test/organizerScreens'
import { renderAppAt } from '../test/renderApp'
import { server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`

describe('Event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  it('tells the organizer that the event is loading', async () => {
    server.use(eventLoadPending(villageFair.id))

    renderAppAt(eventPage)

    expect(await screen.findByText("Chargement de l'événement…")).toHaveAttribute('role', 'status')
  })

  describe('for an event in preparation', () => {
    beforeEach(() => server.use(eventFound(villageFair)))

    it('is titled with the event name', async () => {
      renderAppAt(eventPage)

      expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
    })

    it('names the browser tab after the event', async () => {
      renderAppAt(eventPage)

      await waitFor(() => expect(document.title).toBe('Village fair – Caisse buvette'))
    })

    it('puts the focus on the event name to announce the page', async () => {
      renderAppAt(eventPage)

      const title = await screen.findByRole('heading', { level: 1, name: 'Village fair' })
      await waitFor(() => expect(title).toHaveFocus())
    })

    it('shows that the event is in preparation', async () => {
      renderAppAt(eventPage)

      expect(await screen.findByText('En préparation')).toBeInTheDocument()
    })

    it('shows the event in preparation with its date, cash float and access code', async () => {
      renderAppAt(eventPage)

      await screen.findByRole('heading', { level: 1, name: 'Village fair' })
      expect(descriptionListPairs()).toEqual([
        ['Date', 'lundi 14 juin 2027'],
        ['Fond de caisse', '150,00 €'],
        ["Code d'accès bénévoles", '4821'],
      ])
    })

    it('shows an empty menu', async () => {
      renderAppAt(eventPage)

      const menu = await screen.findByRole('region', { name: 'Carte' })
      expect(within(menu).getByText("Aucun article sur la carte pour l'instant.")).toBeInTheDocument()
    })
  })

  it('keeps the leading zero of the access code', async () => {
    server.use(eventFound({ ...villageFair, volunteerAccessCode: '0482' }))

    renderAppAt(eventPage)

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(descriptionListPairs()).toContainEqual(["Code d'accès bénévoles", '0482'])
  })

  describe('for an unknown event', () => {
    const unknownId = '0b9e4f7a-1c2d-4e3f-8a9b-7c6d5e4f3a2b'
    beforeEach(() => server.use(eventNotFound(unknownId)))

    it('shows that the event does not exist', async () => {
      renderAppAt(`/admin/events/${unknownId}`)

      expect(await screen.findByRole('heading', { level: 1, name: 'Événement introuvable' })).toBeInTheDocument()
      expect(screen.getByText("Cet événement n'existe pas ou plus. Vérifiez le lien.")).toBeInTheDocument()
    })

    it('names the browser tab "Événement introuvable – Caisse buvette"', async () => {
      renderAppAt(`/admin/events/${unknownId}`)

      await waitFor(() => expect(document.title).toBe('Événement introuvable – Caisse buvette'))
    })

    it('offers to prepare a new event', async () => {
      const { user } = renderAppAt(`/admin/events/${unknownId}`)

      await user.click(await screen.findByRole('link', { name: 'Préparer un nouvel événement' }))

      expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
    })
  })

  it('shows "Impossible de joindre le serveur. Réessayez." when the event cannot be loaded', async () => {
    server.use(eventLoadFailsOnce(villageFair.id))

    renderAppAt(eventPage)

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur. Réessayez.')
  })
})
