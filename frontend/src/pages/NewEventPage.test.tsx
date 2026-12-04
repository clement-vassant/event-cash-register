import { screen, waitFor } from '@testing-library/react'
import {
  eventFound,
  eventPrepared,
  eventPreparationNetworkError,
  eventPreparationPending,
  eventPreparationRefused,
  eventPreparationServerError,
  eventPreparationUnreadable,
  eventsListed,
  organizerSession,
  PREPARE_AN_EVENT_HREF,
  villageFair,
  villageFairSummary,
  type EventPreparationErrorCode,
} from '../test/organizerApi'
import {
  ACCESS_CODE_HELP,
  cashFloatField,
  dateField,
  fillNewEventForm,
  nameField,
  NEW_EVENT_FIELDS,
  prepareButton,
  prepareEvent,
  volunteerAccessCodeField,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

async function sentEvent() {
  return lastRequestTo('POST', '/api/events').json()
}

describe('New event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  it('goes back to "Mes événements" from "Retour à mes événements"', async () => {
    server.use(eventsListed([villageFairSummary]))
    const { user } = renderAppAt('/admin/events/new')
    await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })

    await user.click(screen.getByRole('link', { name: 'Retour à mes événements' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Mes événements' })).toBeInTheDocument()
    expect(currentPath()).toBe('/admin/events')
  })

  it('prepares the event through the prepareAnEvent link of "Mes événements" when opened from there', async () => {
    server.use(
      eventsListed([villageFairSummary]),
      eventPrepared(villageFair.id, PREPARE_AN_EVENT_HREF),
      ...eventFound(villageFair),
    )
    const { user } = renderAppAt('/admin/events')
    await user.click(await screen.findByRole('link', { name: 'Nouvel événement' }))
    await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })

    await prepareEvent(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
    expect(requestsTo('POST', PREPARE_AN_EVENT_HREF)).toHaveLength(1)
    expect(requestsTo('POST', '/api/events')).toHaveLength(0)
  })

  it('names the browser tab "Nouvel événement – Caisse buvette"', async () => {
    renderAppAt('/admin/events/new')

    await waitFor(() => expect(document.title).toBe('Nouvel événement – Caisse buvette'))
  })

  it('explains the volunteer access code under its field', async () => {
    renderAppAt('/admin/events/new')

    await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })
    expect(volunteerAccessCodeField()).toHaveAccessibleDescription(ACCESS_CODE_HELP)
  })

  it('prepares an event and sends it to the API with the cash float in cents', async () => {
    server.use(eventPrepared(villageFair.id), ...eventFound(villageFair))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, {
      name: 'Village fair',
      date: '2027-06-14',
      cashFloat: '150,50',
      volunteerAccessCode: '4821',
    })

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(await sentEvent()).toEqual({
      name: 'Village fair',
      date: '2027-06-14',
      cashFloatCents: 15050,
      volunteerAccessCode: '4821',
    })
  })

  it('opens the page of the event once it is prepared', async () => {
    server.use(eventPrepared(villageFair.id), ...eventFound(villageFair))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
    expect(currentPath()).toBe(`/admin/events/${villageFair.id}`)
  })

  it.each([
    ['150', 15000],
    ['150.5', 15050],
    ['0', 0],
    ['1 500', 150000],
  ])('converts the French amount "%s" to %i cents', async (cashFloat, cashFloatCents) => {
    server.use(eventPrepared(villageFair.id), ...eventFound(villageFair))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { cashFloat })

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(await sentEvent()).toMatchObject({ cashFloatCents })
  })

  it('sends the name and the access code as typed, leaving the trimming to the API', async () => {
    server.use(eventPrepared(villageFair.id), ...eventFound(villageFair))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { name: '  Village fair ', volunteerAccessCode: ' 4821' })

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(await sentEvent()).toMatchObject({ name: '  Village fair ', volunteerAccessCode: ' 4821' })
  })

  it('sends an empty date when the organizer leaves it blank', async () => {
    server.use(eventPreparationUnreadable())
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { date: '' })

    await screen.findByText('Date invalide')
    expect(await sentEvent()).toMatchObject({ date: '' })
  })

  it.each<[EventPreparationErrorCode, string, string]>([
    ['EMPTY_EVENT_NAME', NEW_EVENT_FIELDS.name, "Le nom de l'événement est obligatoire."],
    ['EVENT_NAME_TOO_LONG', NEW_EVENT_FIELDS.name, 'Le nom ne doit pas dépasser 80 caractères.'],
    ['NEGATIVE_CASH_FLOAT', NEW_EVENT_FIELDS.cashFloat, 'Le fond de caisse ne peut pas être négatif.'],
  ])('shows the %s refusal under the "%s" field', async (error, fieldLabel, message) => {
    server.use(eventPreparationRefused([error]))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    await screen.findByText(message)
    const field = screen.getByRole('textbox', { name: fieldLabel })
    expect(field).toHaveAccessibleDescription(message)
    expect(field).toBeInvalid()
  })

  it('shows the INVALID_VOLUNTEER_ACCESS_CODE refusal under the access code, before its help', async () => {
    server.use(eventPreparationRefused(['INVALID_VOLUNTEER_ACCESS_CODE']))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { volunteerAccessCode: '12' })

    await screen.findByText("Le code d'accès doit contenir 4 à 6 chiffres.")
    expect(volunteerAccessCodeField()).toHaveAccessibleDescription(
      `Le code d'accès doit contenir 4 à 6 chiffres. ${ACCESS_CODE_HELP}`,
    )
    expect(volunteerAccessCodeField()).toBeInvalid()
  })

  it('shows every refusal from the API under its field', async () => {
    server.use(
      eventPreparationRefused(['EMPTY_EVENT_NAME', 'NEGATIVE_CASH_FLOAT', 'INVALID_VOLUNTEER_ACCESS_CODE']),
    )
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { name: '', cashFloat: '-10', volunteerAccessCode: '12' })

    await screen.findByText("Le nom de l'événement est obligatoire.")
    expect(nameField()).toHaveAccessibleDescription("Le nom de l'événement est obligatoire.")
    expect(cashFloatField()).toHaveAccessibleDescription('Le fond de caisse ne peut pas être négatif.')
    expect(volunteerAccessCodeField()).toHaveAccessibleDescription(
      `Le code d'accès doit contenir 4 à 6 chiffres. ${ACCESS_CODE_HELP}`,
    )
  })

  it('moves the focus to the first field in error', async () => {
    server.use(eventPreparationRefused(['NEGATIVE_CASH_FLOAT', 'INVALID_VOLUNTEER_ACCESS_CODE']))
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { cashFloat: '-10', volunteerAccessCode: '12' })

    await screen.findByText('Le fond de caisse ne peut pas être négatif.')
    await waitFor(() => expect(cashFloatField()).toHaveFocus())
  })

  it('keeps a refusal displayed while the organizer corrects the field', async () => {
    server.use(eventPreparationRefused(['EMPTY_EVENT_NAME']))
    const { user } = renderAppAt('/admin/events/new')
    await prepareEvent(user, { name: '' })
    await screen.findByText("Le nom de l'événement est obligatoire.")

    await user.type(nameField(), 'Village fair')

    expect(nameField()).toHaveAccessibleDescription("Le nom de l'événement est obligatoire.")
  })

  it('clears the previous refusals on the next submission', async () => {
    server.use(eventPreparationRefused(['EMPTY_EVENT_NAME']))
    const { user } = renderAppAt('/admin/events/new')
    await prepareEvent(user, { name: '', volunteerAccessCode: '12' })
    await screen.findByText("Le nom de l'événement est obligatoire.")

    server.use(eventPreparationRefused(['INVALID_VOLUNTEER_ACCESS_CODE']))
    await user.type(nameField(), 'Village fair')
    await user.click(prepareButton())

    await screen.findByText("Le code d'accès doit contenir 4 à 6 chiffres.")
    expect(screen.queryByText("Le nom de l'événement est obligatoire.")).not.toBeInTheDocument()
    expect(nameField()).not.toBeInvalid()
  })

  it('shows an invalid date when the API cannot read it', async () => {
    server.use(eventPreparationUnreadable())
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { date: '' })

    await screen.findByText('Date invalide')
    expect(dateField()).toHaveAccessibleDescription('Date invalide')
    expect(dateField()).toBeInvalid()
  })

  it.each(['abc', ''])(
    'refuses the cash float "%s", which is not an amount, under its field',
    async (cashFloat) => {
      const { user } = renderAppAt('/admin/events/new')

      await prepareEvent(user, { cashFloat })

      await screen.findByText('Montant invalide')
      expect(cashFloatField()).toHaveAccessibleDescription('Montant invalide')
      expect(cashFloatField()).toBeInvalid()
    },
  )

  it.each(['abc', ''])(
    'refuses the cash float "%s", which is not an amount, without calling the API',
    async (cashFloat) => {
      const { user } = renderAppAt('/admin/events/new')

      await prepareEvent(user, { cashFloat })

      await screen.findByText('Montant invalide')
      expect(requestsTo('POST', '/api/events')).toHaveLength(0)
    },
  )

  it('moves the focus to the cash float when the amount cannot be read', async () => {
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user, { cashFloat: 'abc' })

    await screen.findByText('Montant invalide')
    await waitFor(() => expect(cashFloatField()).toHaveFocus())
  })

  it('clears the refusals of the API when the amount cannot be read', async () => {
    server.use(eventPreparationRefused(['EMPTY_EVENT_NAME']))
    const { user } = renderAppAt('/admin/events/new')
    await prepareEvent(user, { name: '' })
    await screen.findByText("Le nom de l'événement est obligatoire.")

    await user.clear(cashFloatField())
    await user.type(cashFloatField(), 'abc')
    await user.click(prepareButton())

    await screen.findByText('Montant invalide')
    expect(screen.queryByText("Le nom de l'événement est obligatoire.")).not.toBeInTheDocument()
  })

  it.each([
    ['the server cannot be reached', eventPreparationNetworkError],
    ['the server fails', eventPreparationServerError],
    ['the API refuses with an unknown code', () => eventPreparationRefused(['SOMETHING_NEW'])],
  ])('shows "Impossible de joindre le serveur. Réessayez." when %s', async (_, answer) => {
    server.use(answer())
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre le serveur. Réessayez.')
  })

  it('keeps the form filled when the server cannot be reached', async () => {
    server.use(eventPreparationNetworkError())
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    await screen.findByRole('alert')
    expect(nameField()).toHaveValue('Village fair')
    expect(dateField()).toHaveValue('2027-06-14')
    expect(cashFloatField()).toHaveValue('150')
    expect(volunteerAccessCodeField()).toHaveValue('4821')
  })

  it('disables the submit button, labelled "Création…", while the event is being prepared', async () => {
    server.use(eventPreparationPending())
    const { user } = renderAppAt('/admin/events/new')

    await prepareEvent(user)

    expect(await screen.findByRole('button', { name: 'Création…' })).toBeDisabled()
  })

  it('leaves every check to the API: the browser never blocks the submission', async () => {
    const { user } = renderAppAt('/admin/events/new')
    await fillNewEventForm(user)

    expect(prepareButton().closest('form')).toHaveAttribute('novalidate')
    for (const field of [nameField(), dateField(), cashFloatField(), volunteerAccessCodeField()]) {
      for (const blockingAttribute of ['required', 'pattern', 'maxlength', 'minlength', 'min', 'max']) {
        expect(field).not.toHaveAttribute(blockingAttribute)
      }
    }
  })
})
