import { screen, within } from '@testing-library/react'
import {
  cashRegisterPath,
  eventFound,
  LEMONADE_ID,
  menuItem,
  organizerSession,
  villageFair,
  type EventView,
} from '../test/organizerApi'
import { findMenuRegion, findShareSection, SHARE_TITLE } from '../test/organizerScreens'
import { renderAppAt } from '../test/renderApp'
import { server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`

const openVillageFair: EventView = {
  ...villageFair,
  status: 'OPEN',
  menu: [menuItem({ id: LEMONADE_ID, name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 })],
}

// The volunteers open the link on their phone: it is absolute, from the origin the organizer reached the app at.
const cashRegisterUrl = (path: string) => `${window.location.origin}${path}`

describe('Sharing the volunteer cash register of an open event', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))
  afterEach(() => vi.restoreAllMocks())

  it('shows "Partager la caisse aux bénévoles" with its QR code', async () => {
    server.use(...eventFound(openVillageFair))
    renderAppAt(eventPage)

    const share = await findShareSection()

    expect(within(share).getByRole('heading', { level: 2, name: SHARE_TITLE })).toBeInTheDocument()
    expect(within(share).getByRole('img', { name: 'QR code de la caisse bénévoles' })).toBeInTheDocument()
  })

  it('explains how the volunteers use the QR code', async () => {
    server.use(...eventFound(openVillageFair))
    renderAppAt(eventPage)

    const share = await findShareSection()

    expect(
      within(share).getByText(
        "Les bénévoles scannent ce QR code avec leur téléphone, puis saisissent le code d'accès.",
      ),
    ).toBeInTheDocument()
  })

  it('shows the absolute link to the volunteer cash register', async () => {
    server.use(...eventFound(openVillageFair))
    renderAppAt(eventPage)

    const share = await findShareSection()

    const url = cashRegisterUrl(cashRegisterPath(villageFair.id))
    expect(within(share).getByRole('link', { name: url })).toHaveAttribute('href', url)
  })

  it('links to the path of the cash register the API gives, without building it', async () => {
    server.use(...eventFound(openVillageFair, { cashRegisterPathAs: '/caisse/v2/stand-4f8a' }))
    renderAppAt(eventPage)

    const share = await findShareSection()

    const url = cashRegisterUrl('/caisse/v2/stand-4f8a')
    expect(within(share).getByRole('link', { name: url })).toHaveAttribute('href', url)
  })

  it('shows the volunteer access code next to the link', async () => {
    server.use(...eventFound(openVillageFair))
    renderAppAt(eventPage)

    const share = await findShareSection()

    expect(within(share).getByText("Code d'accès bénévoles")).toBeInTheDocument()
    expect(within(share).getByText('4821')).toBeInTheDocument()
  })

  it('shows no share panel for an event in preparation', async () => {
    server.use(...eventFound({ ...openVillageFair, status: 'IN_PREPARATION' }))
    renderAppAt(eventPage)

    await findMenuRegion()

    expect(screen.queryByRole('region', { name: SHARE_TITLE })).not.toBeInTheDocument()
  })

  it('copies the link with "Copier le lien" and says "Lien copié."', async () => {
    server.use(...eventFound(openVillageFair))
    const { user } = renderAppAt(eventPage)
    const share = await findShareSection()

    await user.click(within(share).getByRole('button', { name: 'Copier le lien' }))

    const message = await within(share).findByText('Lien copié.')
    expect(message.closest('[role="status"]')).not.toBeNull()
    expect(await navigator.clipboard.readText()).toBe(cashRegisterUrl(cashRegisterPath(villageFair.id)))
  })

  it('says "Copie impossible : sélectionnez le lien." when the browser refuses the copy', async () => {
    server.use(...eventFound(openVillageFair))
    const { user } = renderAppAt(eventPage)
    const share = await findShareSection()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))

    await user.click(within(share).getByRole('button', { name: 'Copier le lien' }))

    expect(await within(share).findByRole('alert')).toHaveTextContent('Copie impossible : sélectionnez le lien.')
  })
})
