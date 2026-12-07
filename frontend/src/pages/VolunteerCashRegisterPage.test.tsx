import { screen, waitFor } from '@testing-library/react'
import { cashRegisterPath, villageFair } from '../test/organizerApi'
import { currentPath, renderAppAt } from '../test/renderApp'
import { requestsSent } from '../test/server'

// The address the QR code of an open event leads to.
const volunteerCashRegister = cashRegisterPath(villageFair.id)

function findTitle() {
  return screen.findByRole('heading', { level: 1, name: 'Caisse bénévoles' })
}

describe('Volunteer cash register page', () => {
  it('is titled "Caisse bénévoles"', async () => {
    renderAppAt(volunteerCashRegister)

    expect(await findTitle()).toBeInTheDocument()
  })

  it('names the browser tab "Caisse bénévoles – Caisse buvette"', async () => {
    renderAppAt(volunteerCashRegister)

    await waitFor(() => expect(document.title).toBe('Caisse bénévoles – Caisse buvette'))
  })

  it('says "La caisse sera bientôt disponible."', async () => {
    renderAppAt(volunteerCashRegister)

    await findTitle()
    expect(screen.getByRole('status')).toHaveTextContent('La caisse sera bientôt disponible.')
  })

  it('asks the volunteer to keep the page', async () => {
    renderAppAt(volunteerCashRegister)

    await findTitle()
    expect(
      screen.getByText("Gardez cette page : c'est ici que vous entrerez dans la caisse avec le code d'accès."),
    ).toBeInTheDocument()
  })

  it('opens without logging in as the organizer', async () => {
    renderAppAt(volunteerCashRegister)

    await findTitle()
    expect(currentPath()).toBe(volunteerCashRegister)
    expect(screen.queryByRole('heading', { name: 'Connexion organisateur' })).not.toBeInTheDocument()
  })

  it('calls no API', async () => {
    renderAppAt(volunteerCashRegister)

    await findTitle()
    expect(requestsSent()).toEqual([])
  })

  it('gives the theme toggle a 56 px touch target', async () => {
    renderAppAt(volunteerCashRegister)

    await findTitle()
    expect(screen.getByRole('button', { name: 'Activer le thème sombre' })).toHaveStyle({
      width: '56px',
      height: '56px',
    })
  })
})
