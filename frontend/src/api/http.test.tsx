import { cleanup, screen } from '@testing-library/react'
import {
  eventFound,
  eventPrepared,
  eventsListed,
  organizerSession,
  PREPARE_AN_EVENT_HREF,
  SESSION_TOKEN,
  storedSessionToken,
  villageFair,
  villageFairSummary,
} from '../test/organizerApi'
import { prepareEvent, signIn } from '../test/organizerScreens'
import { renderAppAt } from '../test/renderApp'
import { lastRequestTo, server } from '../test/server'
import {
  cashRegisterSessionRefused,
  cashRegisterShown,
  enterTheCashRegisterPath,
  showTheCashRegisterPath,
  standOpen,
  storeVolunteerToken,
  VILLAGE_FAIR_ACCESS_CODE,
  VILLAGE_FAIR_ID,
  volunteerCashRegisterPage,
  VOLUNTEER_TOKEN,
} from '../test/volunteerApi'
import { enterWith, findCashRegisterTitle } from '../test/volunteerScreens'

describe('Session token', () => {
  it('sends the session token received at login with the next API calls', async () => {
    server.use(
      ...organizerSession({ signedIn: false }),
      eventsListed([]),
      eventPrepared(villageFair.id, PREPARE_AN_EVENT_HREF),
      ...eventFound(villageFair),
    )
    const { user } = renderAppAt('/admin/login')
    await signIn(user)
    await user.click(await screen.findByRole('link', { name: 'Préparer un événement' }))

    await prepareEvent(user)

    await screen.findByRole('heading', { level: 1, name: 'Village fair' })
    expect(lastRequestTo('POST', PREPARE_AN_EVENT_HREF).headers.get('Authorization')).toBe(`Bearer ${SESSION_TOKEN}`)
    expect(lastRequestTo('GET', `/api/events/${villageFair.id}`).headers.get('Authorization')).toBe(
      `Bearer ${SESSION_TOKEN}`,
    )
  })

  it('sends no session token with the login request', async () => {
    server.use(...organizerSession({ signedIn: true }), eventsListed([villageFairSummary]))
    const { user } = renderAppAt('/admin/login')

    await signIn(user)

    await screen.findByRole('heading', { level: 1, name: 'Mes événements' })
    expect(lastRequestTo('POST', '/api/organizer/session').headers.get('Authorization')).toBeNull()
  })

  it('keeps the organizer signed in when the app is opened again in the same tab', async () => {
    server.use(...organizerSession({ signedIn: false }), eventsListed([villageFairSummary]))
    const { user } = renderAppAt('/admin/login')
    await signIn(user)
    await screen.findByRole('heading', { level: 1, name: 'Mes événements' })
    cleanup()

    renderAppAt('/admin/events/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Nouvel événement' })).toBeInTheDocument()
    expect(storedSessionToken()).toBe(SESSION_TOKEN)
  })
})

describe('Volunteer session token', () => {
  it('sends the volunteer session token instead of the organizer one to the cash register', async () => {
    server.use(...organizerSession({ signedIn: true }), cashRegisterShown())
    storeVolunteerToken(VILLAGE_FAIR_ID)

    renderAppAt(volunteerCashRegisterPage(VILLAGE_FAIR_ID))

    await findCashRegisterTitle('Village fair')
    expect(lastRequestTo('GET', showTheCashRegisterPath(VILLAGE_FAIR_ID)).headers.get('Authorization')).toBe(
      `Bearer ${VOLUNTEER_TOKEN}`,
    )
  })

  it('sends no token, not even the organizer one, with the access code', async () => {
    server.use(...organizerSession({ signedIn: true }), standOpen(), cashRegisterShown())
    const { user } = renderAppAt(volunteerCashRegisterPage(VILLAGE_FAIR_ID))

    await enterWith(user, VILLAGE_FAIR_ACCESS_CODE)

    await findCashRegisterTitle('Village fair')
    expect(lastRequestTo('POST', enterTheCashRegisterPath(VILLAGE_FAIR_ID)).headers.get('Authorization')).toBeNull()
  })

  it('keeps the organizer signed in when the cash register refuses the volunteer session', async () => {
    server.use(...organizerSession({ signedIn: true }), cashRegisterSessionRefused(), eventsListed([villageFairSummary]))
    storeVolunteerToken(VILLAGE_FAIR_ID)
    renderAppAt(volunteerCashRegisterPage(VILLAGE_FAIR_ID))
    await screen.findByText('Votre accès a expiré, saisissez à nouveau le code.')
    cleanup()

    renderAppAt('/admin/events')

    expect(await screen.findByRole('heading', { level: 1, name: 'Mes événements' })).toBeInTheDocument()
    expect(storedSessionToken()).toBe(SESSION_TOKEN)
  })
})
