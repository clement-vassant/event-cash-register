import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import type { HttpHandler } from 'msw'
import {
  COFFEE_ID,
  COLA_ID,
  PANCAKE_ID,
  eventLoadFailsOnce,
  eventFound,
  eventNotFound,
  eventWithMenu,
  LEMONADE_ID,
  menuItem,
  addAMenuItemHref,
  eventSelfHref,
  menuItemAddRefused,
  menuItemRemovalRefused,
  menuItemRevisionRefused,
  removeAMenuItemHref,
  reviseAMenuItemHref,
  menuWriteNetworkError,
  menuWritePending,
  menuWriteServerError,
  menuWriteUnauthorized,
  organizerSession,
  storedSessionToken,
  villageFair,
  type EventView,
} from '../test/organizerApi'
import {
  addItemForm,
  addMenuItem,
  addToMenuButton,
  askToRemove,
  editButton,
  fillMenuItemForm,
  findAddItemForm,
  findMenuRegion,
  menuItemFields,
  menuItems,
  menuRegion,
  menuTitle,
  openRevision,
  removalConfirmation,
  removeButton,
  removeMenuItem,
  reviseItemForm,
  reviseMenuItem,
} from '../test/organizerScreens'
import { currentPath, renderAppAt } from '../test/renderApp'
import { lastRequestTo, requestsTo, server } from '../test/server'

const eventPage = `/admin/events/${villageFair.id}`
const addHref = addAMenuItemHref(villageFair.id)

const EMPTY_MENU = "Aucun article sur la carte pour l'instant."
const SERVER_UNREACHABLE = 'Impossible de joindre le serveur. Réessayez.'
const ITEM_GONE = "Cet article n'est plus sur la carte."
const RELOAD_FAILED = 'Impossible de recharger la carte. Rechargez la page.'
const CHANGED_MEANWHILE = 'La carte a été modifiée entre-temps. Vérifiez-la puis recommencez.'
const SETTINGS_FROZEN = 'La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.'

const lemonade = menuItem({
  id: LEMONADE_ID,
  name: 'Lemonade 25 cl',
  category: 'DRINK',
  priceCents: 200,
})
const cola = menuItem({
  id: COLA_ID,
  name: 'Cola 33 cl',
  category: 'DRINK',
  priceCents: 250,
})
const pancake = menuItem({
  id: PANCAKE_ID,
  name: 'Pancake',
  category: 'FOOD',
  priceCents: 300,
})
const coffee = menuItem({
  id: COFFEE_ID,
  name: 'Coffee',
  category: 'DRINK',
  priceCents: 150,
})

function villageFairWith(menu: EventView['menu']): EventView {
  return { ...villageFair, menu }
}

// The screen opens the event from its address, then reads it again through its self link after each write.
function eventReadsThroughSelf() {
  return requestsTo('GET', eventSelfHref(villageFair.id))
}

async function announcement(text: string) {
  const message = await within(menuRegion()).findByText(text)
  expect(message.closest('[role="status"]')).not.toBeNull()
  return message
}

describe('Menu of the event page', () => {
  beforeEach(() => server.use(...organizerSession({ signedIn: true })))

  describe('display', () => {
    it('shows an empty menu with the add form', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(within(menu).getByText(EMPTY_MENU)).toBeInTheDocument()
      expect(within(menu).queryByRole('list', { name: 'Articles de la carte' })).not.toBeInTheDocument()
      expect(within(menu).getByRole('form', { name: 'Ajouter un article' })).toBeInTheDocument()
    })

    it('lists the menu items in the order the API returns them', async () => {
      server.use(...eventWithMenu(villageFairWith([pancake, coffee, lemonade])))
      renderAppAt(eventPage)

      await findMenuRegion()

      const [first, second, third] = menuItems()
      expect(menuItems()).toHaveLength(3)
      expect(first).toHaveTextContent('Pancake')
      expect(first).toHaveTextContent('Nourriture')
      expect(first).toHaveTextContent(/3,00\s€/)
      expect(second).toHaveTextContent('Coffee')
      expect(second).toHaveTextContent('Boissons')
      expect(second).toHaveTextContent(/1,50\s€/)
      expect(third).toHaveTextContent('Lemonade 25 cl')
      expect(third).toHaveTextContent('Boissons')
      expect(third).toHaveTextContent(/2,00\s€/)
    })

    it('offers to revise or remove each item while the event is in preparation', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(editButton('Lemonade 25 cl')).toBeInTheDocument()
      expect(removeButton('Lemonade 25 cl')).toBeInTheDocument()
    })

    it('hides the add form when the API does not offer to add an item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade]), { unavailable: ['addAMenuItem'] }))
      renderAppAt(eventPage)

      const menu = await findMenuRegion()

      expect(menuItems()).toHaveLength(1)
      expect(within(menu).queryByRole('form', { name: 'Ajouter un article' })).not.toBeInTheDocument()
      expect(within(menu).queryByRole('button', { name: 'Ajouter à la carte' })).not.toBeInTheDocument()
    })

    it('hides "Modifier" when the API does not offer to revise the item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade]), { unavailable: ['reviseAMenuItem'] }))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(screen.queryByRole('button', { name: 'Modifier Lemonade 25 cl' })).not.toBeInTheDocument()
      expect(removeButton('Lemonade 25 cl')).toBeInTheDocument()
    })

    it('hides "Retirer" when the API does not offer to remove the item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade]), { unavailable: ['removeAMenuItem'] }))
      renderAppAt(eventPage)

      await findMenuRegion()

      expect(screen.queryByRole('button', { name: /^Retirer/ })).not.toBeInTheDocument()
      expect(editButton('Lemonade 25 cl')).toBeInTheDocument()
    })

    it('offers only the actions of the event read again after a write', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee, lemonade])))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(...eventFound(villageFairWith([coffee]), { unavailable: ['removeAMenuItem'] }))

      await removeMenuItem(user, 'Lemonade 25 cl')

      await announcement('« Lemonade 25 cl » retiré de la carte.')
      expect(screen.queryByRole('button', { name: /^Retirer/ })).not.toBeInTheDocument()
      expect(editButton('Coffee')).toBeInTheDocument()
    })
  })

  describe('adding an item', () => {
    it('starts with Boissons chosen', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      const fields = menuItemFields(await findAddItemForm())

      expect(fields.name).toHaveValue('')
      expect(fields.drink).toBeChecked()
      expect(fields.food).not.toBeChecked()
      expect(fields.price).toHaveValue('')
    })

    it('adds the item through the addAMenuItem link of the event', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user)

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      expect(requestsTo('POST', addHref)).toHaveLength(1)
    })

    it('sends the item to the API with its price in cents', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, {
        name: 'Lemonade 25 cl',
        category: 'DRINK',
        price: '2,50',
      })

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      expect(await lastRequestTo('POST', addHref).json()).toEqual({
        name: 'Lemonade 25 cl',
        category: 'DRINK',
        priceCents: 250,
      })
    })

    it('adds an item to the menu', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, {
        name: 'Lemonade 25 cl',
        price: '2,50',
      })

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      const [row] = menuItems()
      expect(menuItems()).toHaveLength(1)
      expect(row).toHaveTextContent('Lemonade 25 cl')
      expect(row).toHaveTextContent(/2,50\s€/)
      expect(within(menuRegion()).queryByText(EMPTY_MENU)).not.toBeInTheDocument()
    })

    it('adds the new item after the existing ones', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee])))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { name: 'Lemonade 25 cl' })

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      expect(menuItems()[0]).toHaveTextContent('Coffee')
      expect(menuItems()[1]).toHaveTextContent('Lemonade 25 cl')
    })

    it('reads the event again from the API once the item is added', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user)

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      expect(eventReadsThroughSelf()).toHaveLength(1)
    })

    it('shows the name the API stored after adding', async () => {
      server.use(
        ...eventWithMenu(villageFair, {
          storesNameAs: (typed) => typed.trim().replace(/\s+/g, ' '),
        }),
      )
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { name: ' Lemonade  25 cl ' })

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      expect(await lastRequestTo('POST', addHref).json()).toMatchObject({
        name: ' Lemonade  25 cl ',
      })
      expect(editButton('Lemonade 25 cl')).toBeInTheDocument()
    })

    it('adds a food item', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, {
        name: 'Pancake',
        category: 'FOOD',
        price: '3',
      })

      await announcement('« Pancake » ajouté à la carte.')
      expect(await lastRequestTo('POST', addHref).json()).toEqual({
        name: 'Pancake',
        category: 'FOOD',
        priceCents: 300,
      })
      expect(menuItems()[0]).toHaveTextContent('Nourriture')
    })

    it('keeps the category for the next item and clears the name and price', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, {
        name: 'Hot dog',
        category: 'FOOD',
        price: '3,50',
      })

      await announcement('« Hot dog » ajouté à la carte.')
      const fields = menuItemFields(addItemForm())
      expect(fields.name).toHaveValue('')
      expect(fields.price).toHaveValue('')
      expect(fields.food).toBeChecked()
    })

    it('puts the focus back on the name to type the next item', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user)

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      await waitFor(() => expect(menuItemFields(addItemForm()).name).toHaveFocus())
    })

    it('shows every input refusal from the API under its field', async () => {
      server.use(menuItemAddRefused(400, ['EMPTY_MENU_ITEM_NAME', 'INVALID_PRICE']), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { name: '', price: '0' })

      await screen.findByText("Le nom de l'article est obligatoire.")
      const fields = menuItemFields(addItemForm())
      expect(fields.name).toHaveAccessibleDescription("Le nom de l'article est obligatoire.")
      expect(fields.name).toBeInvalid()
      expect(fields.price).toHaveAccessibleDescription('Le prix doit être supérieur à 0,00 €.')
      expect(fields.price).toBeInvalid()
    })

    it('moves the focus to the first field in error', async () => {
      server.use(menuItemAddRefused(400, ['EMPTY_MENU_ITEM_NAME', 'INVALID_PRICE']), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { name: '', price: '0' })

      await screen.findByText("Le nom de l'article est obligatoire.")
      await waitFor(() => expect(menuItemFields(addItemForm()).name).toHaveFocus())
    })

    it('shows that the price must be above zero', async () => {
      server.use(menuItemAddRefused(400, ['INVALID_PRICE']), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { price: '-1' })

      await screen.findByText('Le prix doit être supérieur à 0,00 €.')
      expect(await lastRequestTo('POST', addHref).json()).toMatchObject({
        priceCents: -100,
      })
      await waitFor(() => expect(menuItemFields(addItemForm()).price).toHaveFocus())
    })

    it('shows that the item name is too long', async () => {
      server.use(menuItemAddRefused(400, ['MENU_ITEM_NAME_TOO_LONG']), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, {
        name: 'Homemade lemonade with fresh mint and lime 50 cl',
      })

      await screen.findByText('Le nom ne doit pas dépasser 40 caractères.')
      expect(menuItemFields(addItemForm()).name).toHaveAccessibleDescription(
        'Le nom ne doit pas dépasser 40 caractères.',
      )
    })

    it('shows that the name is already on the menu and keeps what was typed', async () => {
      server.use(menuItemAddRefused(409, ['MENU_ITEM_NAME_ALREADY_TAKEN']), ...eventWithMenu(villageFairWith([cola])))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { name: 'cola 33 cl', price: '2,50' })

      await screen.findByText('Un article porte déjà ce nom sur la carte.')
      const fields = menuItemFields(addItemForm())
      expect(fields.name).toHaveAccessibleDescription('Un article porte déjà ce nom sur la carte.')
      expect(fields.name).toBeInvalid()
      expect(fields.name).toHaveValue('cola 33 cl')
      expect(fields.price).toHaveValue('2,50')
      await waitFor(() => expect(fields.name).toHaveFocus())
      expect(menuItems()).toHaveLength(1)
    })

    it('clears the previous refusals on the next submission', async () => {
      server.use(menuItemAddRefused(400, ['EMPTY_MENU_ITEM_NAME']), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await addMenuItem(user, { name: '' })
      await screen.findByText("Le nom de l'article est obligatoire.")

      await fillMenuItemForm(user, addItemForm(), { name: 'Lemonade 25 cl' })
      await user.click(addToMenuButton())

      await announcement('« Lemonade 25 cl » ajouté à la carte.')
      expect(screen.queryByText("Le nom de l'article est obligatoire.")).not.toBeInTheDocument()
      expect(menuItemFields(addItemForm()).name).not.toBeInvalid()
    })

    it.each(['abc', ''])('refuses the price "%s", which is not an amount, under its field', async (price) => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { price })

      await screen.findByText('Montant invalide')
      const fields = menuItemFields(addItemForm())
      expect(fields.price).toHaveAccessibleDescription('Montant invalide')
      expect(fields.price).toBeInvalid()
      await waitFor(() => expect(fields.price).toHaveFocus())
    })

    it.each(['abc', ''])('refuses a price "%s" that is not an amount without calling the API', async (price) => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, { price })

      await screen.findByText('Montant invalide')
      expect(requestsTo('POST', addHref)).toHaveLength(0)
    })

    it('clears the refusals of the API when the price cannot be read', async () => {
      server.use(menuItemAddRefused(400, ['EMPTY_MENU_ITEM_NAME']), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await addMenuItem(user, { name: '' })
      await screen.findByText("Le nom de l'article est obligatoire.")

      await fillMenuItemForm(user, addItemForm(), { price: 'abc' })
      await user.click(addToMenuButton())

      await screen.findByText('Montant invalide')
      expect(screen.queryByText("Le nom de l'article est obligatoire.")).not.toBeInTheDocument()
    })

    it('disables the add button, labelled "Ajout…", while the item is being added', async () => {
      server.use(...menuWritePending(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user)

      expect(await screen.findByRole('button', { name: 'Ajout…' })).toBeDisabled()
    })

    it.each([
      ['the server cannot be reached', menuWriteNetworkError],
      ['the server fails', menuWriteServerError],
      ['the API refuses with an unknown code', () => [menuItemAddRefused(400, ['SOMETHING_NEW'])]],
    ])('shows "Impossible de joindre le serveur. Réessayez." in the form when %s', async (_, answer) => {
      server.use(...answer(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user)

      expect(await within(addItemForm()).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
    })

    it('keeps the form filled when the server cannot be reached', async () => {
      server.use(...menuWriteNetworkError(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user, {
        name: 'Pancake',
        category: 'FOOD',
        price: '3,00',
      })

      await within(addItemForm()).findByRole('alert')
      const fields = menuItemFields(addItemForm())
      expect(fields.name).toHaveValue('Pancake')
      expect(fields.food).toBeChecked()
      expect(fields.price).toHaveValue('3,00')
    })

    it('leaves every check to the API: the browser never blocks the submission', async () => {
      server.use(...eventWithMenu(villageFair))
      renderAppAt(eventPage)

      const form = await findAddItemForm()

      expect(form).toHaveAttribute('novalidate')
      const { name, price } = menuItemFields(form)
      for (const field of [name, price]) {
        for (const blockingAttribute of ['required', 'pattern', 'maxlength', 'minlength', 'min', 'max']) {
          expect(field).not.toHaveAttribute(blockingAttribute)
        }
      }
    })
  })

  describe('revising an item', () => {
    const lemonadeTypo = menuItem({
      id: LEMONADE_ID,
      name: 'Lemonade 25cl',
      priceCents: 200,
    })

    it('opens the revision in the row, filled with the item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)

      const form = await openRevision(user, 'Lemonade 25cl')

      expect(
        within(menuItems()[0]).getByRole('form', {
          name: 'Corriger Lemonade 25cl',
        }),
      ).toBe(form)
      const fields = menuItemFields(form)
      expect(fields.name).toHaveValue('Lemonade 25cl')
      expect(fields.drink).toBeChecked()
      expect(fields.price).toHaveValue('2,00')
    })

    it('puts the focus on the name when the revision opens', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)

      const form = await openRevision(user, 'Lemonade 25cl')

      await waitFor(() => expect(menuItemFields(form).name).toHaveFocus())
    })

    it('sends the whole revised item through the reviseAMenuItem link of the item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25cl', {
        name: 'Lemonade 25 cl',
        price: '2,50',
      })

      await announcement('« Lemonade 25 cl » corrigé.')
      expect(await lastRequestTo('PUT', reviseAMenuItemHref(villageFair.id, LEMONADE_ID)).json()).toEqual({
        name: 'Lemonade 25 cl',
        category: 'DRINK',
        priceCents: 250,
      })
    })

    it('revises an item in place', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee, lemonadeTypo])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25cl', {
        name: 'Lemonade 25 cl',
        price: '2,50',
      })

      await announcement('« Lemonade 25 cl » corrigé.')
      expect(screen.queryByRole('form', { name: /^Corriger/ })).not.toBeInTheDocument()
      expect(menuItems()).toHaveLength(2)
      expect(menuItems()[1]).toHaveTextContent('Lemonade 25 cl')
      expect(menuItems()[1]).toHaveTextContent(/2,50\s€/)
    })

    it('reads the event again from the API once the item is revised', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25cl', { name: 'Lemonade 25 cl' })

      await announcement('« Lemonade 25 cl » corrigé.')
      expect(eventReadsThroughSelf()).toHaveLength(1)
    })

    it('puts the focus on the edit button of the revised item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25cl', { name: 'Lemonade 25 cl' })

      await announcement('« Lemonade 25 cl » corrigé.')
      await waitFor(() => expect(editButton('Lemonade 25 cl')).toHaveFocus())
    })

    it('cancels a revision without calling the API', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)
      const form = await openRevision(user, 'Lemonade 25cl')
      await fillMenuItemForm(user, form, { name: 'Lemonade 25 cl' })

      await user.click(within(form).getByRole('button', { name: 'Annuler' }))

      expect(screen.queryByRole('form', { name: /^Corriger/ })).not.toBeInTheDocument()
      expect(menuItems()[0]).toHaveTextContent('Lemonade 25cl')
      expect(requestsTo('PUT', reviseAMenuItemHref(villageFair.id, LEMONADE_ID))).toHaveLength(0)
    })

    it('puts the focus back on the edit button after cancelling a revision', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonadeTypo])))
      const { user } = renderAppAt(eventPage)
      const form = await openRevision(user, 'Lemonade 25cl')

      await user.click(within(form).getByRole('button', { name: 'Annuler' }))

      await waitFor(() => expect(editButton('Lemonade 25cl')).toHaveFocus())
    })

    it('shows that the new name is already on the menu', async () => {
      server.use(
        menuItemRevisionRefused(LEMONADE_ID, 409, ['MENU_ITEM_NAME_ALREADY_TAKEN']),
        ...eventWithMenu(villageFairWith([cola, lemonade])),
      )
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25 cl', { name: 'Cola 33 cl' })

      await screen.findByText('Un article porte déjà ce nom sur la carte.')
      const fields = menuItemFields(reviseItemForm('Lemonade 25 cl'))
      expect(fields.name).toHaveAccessibleDescription('Un article porte déjà ce nom sur la carte.')
      expect(fields.name).toHaveValue('Cola 33 cl')
      await waitFor(() => expect(fields.name).toHaveFocus())
      expect(menuItems()[0]).toHaveTextContent('Cola 33 cl')
    })

    it('shows the input refusals of a revision under their fields', async () => {
      server.use(
        menuItemRevisionRefused(LEMONADE_ID, 400, ['EMPTY_MENU_ITEM_NAME', 'INVALID_PRICE']),
        ...eventWithMenu(villageFairWith([lemonade])),
      )
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25 cl', { name: '', price: '0' })

      await screen.findByText("Le nom de l'article est obligatoire.")
      const fields = menuItemFields(reviseItemForm('Lemonade 25 cl'))
      expect(fields.name).toHaveAccessibleDescription("Le nom de l'article est obligatoire.")
      expect(fields.name).toBeInvalid()
      expect(fields.price).toHaveAccessibleDescription('Le prix doit être supérieur à 0,00 €.')
      expect(fields.price).toBeInvalid()
    })

    it('refuses a revised price that is not an amount without calling the API', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25 cl', { price: 'abc' })

      await screen.findByText('Montant invalide')
      expect(menuItemFields(reviseItemForm('Lemonade 25 cl')).price).toHaveAccessibleDescription('Montant invalide')
      expect(requestsTo('PUT', reviseAMenuItemHref(villageFair.id, LEMONADE_ID))).toHaveLength(0)
    })

    it('disables the save button, labelled "Enregistrement…", while the item is being revised', async () => {
      server.use(...menuWritePending(), ...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25 cl', { price: '2,50' })

      expect(await screen.findByRole('button', { name: 'Enregistrement…' })).toBeDisabled()
    })

    it('keeps the revision filled when the server cannot be reached', async () => {
      server.use(...menuWriteNetworkError(), ...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      await reviseMenuItem(user, 'Lemonade 25 cl', { price: '2,50' })

      const form = reviseItemForm('Lemonade 25 cl')
      expect(await within(form).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
      expect(menuItemFields(form).price).toHaveValue('2,50')
    })

    it('opens only one row at a time', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee, lemonade])))
      const { user } = renderAppAt(eventPage)
      await openRevision(user, 'Coffee')

      await user.click(editButton('Lemonade 25 cl'))

      expect(screen.queryByRole('form', { name: 'Corriger Coffee' })).not.toBeInTheDocument()
      expect(reviseItemForm('Lemonade 25 cl')).toBeInTheDocument()
    })

    it('closes an open revision without saving it when asking to remove another item', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee, lemonade])))
      const { user } = renderAppAt(eventPage)
      await openRevision(user, 'Coffee')

      await user.click(removeButton('Lemonade 25 cl'))

      expect(screen.queryByRole('form', { name: 'Corriger Coffee' })).not.toBeInTheDocument()
      expect(removalConfirmation('Lemonade 25 cl')).toBeInTheDocument()
      expect(requestsTo('PUT', reviseAMenuItemHref(villageFair.id, COFFEE_ID))).toHaveLength(0)
    })
  })

  describe('removing an item', () => {
    it('asks for confirmation in the row before removing an item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      const confirmation = await askToRemove(user, 'Lemonade 25 cl')

      expect(
        within(menuItems()[0]).getByRole('group', {
          name: 'Retirer « Lemonade 25 cl » de la carte ?',
        }),
      ).toBe(confirmation)
      expect(within(confirmation).getByRole('button', { name: 'Retirer' })).toBeInTheDocument()
      expect(requestsTo('DELETE', removeAMenuItemHref(villageFair.id, LEMONADE_ID))).toHaveLength(0)
    })

    it('puts the focus on "Annuler" when asking for confirmation', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      const confirmation = await askToRemove(user, 'Lemonade 25 cl')

      await waitFor(() => expect(within(confirmation).getByRole('button', { name: 'Annuler' })).toHaveFocus())
    })

    it('cancels a removal without calling the API', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)
      const confirmation = await askToRemove(user, 'Lemonade 25 cl')

      await user.click(within(confirmation).getByRole('button', { name: 'Annuler' }))

      expect(screen.queryByRole('group', { name: /^Retirer/ })).not.toBeInTheDocument()
      expect(menuItems()[0]).toHaveTextContent('Lemonade 25 cl')
      expect(requestsTo('DELETE', removeAMenuItemHref(villageFair.id, LEMONADE_ID))).toHaveLength(0)
    })

    it('puts the focus back on the remove button after cancelling a removal', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)
      const confirmation = await askToRemove(user, 'Lemonade 25 cl')

      await user.click(within(confirmation).getByRole('button', { name: 'Annuler' }))

      await waitFor(() => expect(removeButton('Lemonade 25 cl')).toHaveFocus())
    })

    it('removes an item once confirmed, through the removeAMenuItem link of the item', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee, lemonade])))
      const { user } = renderAppAt(eventPage)

      await removeMenuItem(user, 'Lemonade 25 cl')

      await announcement('« Lemonade 25 cl » retiré de la carte.')
      expect(requestsTo('DELETE', removeAMenuItemHref(villageFair.id, LEMONADE_ID))).toHaveLength(1)
      expect(menuItems()).toHaveLength(1)
      expect(menuItems()[0]).toHaveTextContent('Coffee')
      expect(eventReadsThroughSelf()).toHaveLength(1)
    })

    it('puts the focus on the menu title once the item is removed', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee, lemonade])))
      const { user } = renderAppAt(eventPage)

      await removeMenuItem(user, 'Lemonade 25 cl')

      await announcement('« Lemonade 25 cl » retiré de la carte.')
      await waitFor(() => expect(menuTitle()).toHaveFocus())
    })

    it('shows the empty menu after removing the last item', async () => {
      server.use(...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      await removeMenuItem(user, 'Lemonade 25 cl')

      expect(await within(menuRegion()).findByText(EMPTY_MENU)).toBeInTheDocument()
      expect(addItemForm()).toBeInTheDocument()
    })

    it('disables the confirm button, labelled "Retrait…", while the item is being removed', async () => {
      server.use(...menuWritePending(), ...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      await removeMenuItem(user, 'Lemonade 25 cl')

      expect(await screen.findByRole('button', { name: 'Retrait…' })).toBeDisabled()
    })

    it('shows "Impossible de joindre le serveur. Réessayez." in the confirmation when the server is unreachable', async () => {
      server.use(...menuWriteNetworkError(), ...eventWithMenu(villageFairWith([lemonade])))
      const { user } = renderAppAt(eventPage)

      await removeMenuItem(user, 'Lemonade 25 cl')

      const confirmation = removalConfirmation('Lemonade 25 cl')
      expect(await within(confirmation).findByRole('alert')).toHaveTextContent(SERVER_UNREACHABLE)
    })
  })

  describe('when the menu or the event changed meanwhile', () => {
    const writes: [string, (user: UserEvent) => Promise<void>, () => HttpHandler][] = [
      [
        'adding an item',
        (user) => addMenuItem(user, { name: 'Coffee' }),
        () => menuItemAddRefused(409, ['EVENT_CHANGED_MEANWHILE']),
      ],
      [
        'revising an item',
        (user) => reviseMenuItem(user, 'Lemonade 25 cl', { price: '2,50' }),
        () => menuItemRevisionRefused(LEMONADE_ID, 409, ['EVENT_CHANGED_MEANWHILE']),
      ],
      [
        'removing an item',
        (user) => removeMenuItem(user, 'Lemonade 25 cl'),
        () => menuItemRemovalRefused(LEMONADE_ID, 409, ['EVENT_CHANGED_MEANWHILE']),
      ],
    ]

    const itemWrites: [string, (user: UserEvent) => Promise<void>, () => HttpHandler][] = [
      [
        'revising',
        (user) => reviseMenuItem(user, 'Lemonade 25 cl', { price: '2,50' }),
        () => menuItemRevisionRefused(LEMONADE_ID, 404, ['MENU_ITEM_NOT_FOUND']),
      ],
      [
        'removing',
        (user) => removeMenuItem(user, 'Lemonade 25 cl'),
        () => menuItemRemovalRefused(LEMONADE_ID, 404, ['MENU_ITEM_NOT_FOUND']),
      ],
    ]

    it.each(itemWrites)(
      'tells the organizer the item is no longer on the menu when %s it',
      async (_, write, refusal) => {
        server.use(...eventWithMenu(villageFairWith([coffee, lemonade])))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refusal(), ...eventFound(villageFairWith([coffee])))

        await write(user)

        expect(await within(menuRegion()).findByRole('alert')).toHaveTextContent(ITEM_GONE)
        await waitFor(() => expect(menuItems()).toHaveLength(1))
        expect(menuItems()[0]).toHaveTextContent('Coffee')
        expect(screen.queryByRole('form', { name: /^Corriger/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('group', { name: /^Retirer/ })).not.toBeInTheDocument()
      },
    )

    it.each(writes)(
      'shows the menu as another organizer left it when %s after their change',
      async (_, write, refusal) => {
        server.use(...eventWithMenu(villageFairWith([lemonade])))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refusal(), ...eventFound(villageFairWith([lemonade, pancake])))

        await write(user)

        expect(await within(menuRegion()).findByRole('alert')).toHaveTextContent(CHANGED_MEANWHILE)
        await waitFor(() => expect(menuItems()).toHaveLength(2))
        expect(menuItems()[1]).toHaveTextContent('Pancake')
        expect(screen.queryByRole('form', { name: /^Corriger/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('group', { name: /^Retirer/ })).not.toBeInTheDocument()
      },
    )

    const writesOnAnOpenStand: [string, (user: UserEvent) => Promise<void>, () => HttpHandler][] = [
      [
        'adding an item',
        (user) => addMenuItem(user, { name: 'Coffee' }),
        () => menuItemAddRefused(409, ['EVENT_NOT_IN_PREPARATION']),
      ],
      [
        'revising an item',
        (user) => reviseMenuItem(user, 'Lemonade 25 cl', { price: '2,50' }),
        () => menuItemRevisionRefused(LEMONADE_ID, 409, ['EVENT_NOT_IN_PREPARATION']),
      ],
      [
        'removing an item',
        (user) => removeMenuItem(user, 'Lemonade 25 cl'),
        () => menuItemRemovalRefused(LEMONADE_ID, 409, ['EVENT_NOT_IN_PREPARATION']),
      ],
    ]

    it.each(writesOnAnOpenStand)(
      'says the menu can no longer change and shows it frozen when %s after the stand opened',
      async (_, write, refusal) => {
        server.use(...eventWithMenu(villageFairWith([lemonade])))
        const { user } = renderAppAt(eventPage)
        await findMenuRegion()
        server.use(refusal(), ...eventFound({ ...villageFairWith([lemonade]), status: 'OPEN' }))

        await write(user)

        expect(await within(menuRegion()).findByRole('alert')).toHaveTextContent(SETTINGS_FROZEN)
        expect(await screen.findByText('Ouverte')).toBeInTheDocument()
        expect(menuItems()).toHaveLength(1)
        expect(menuItems()[0]).toHaveTextContent(/2,00\s€/)
        expect(screen.queryByRole('form', { name: /^Corriger/ })).not.toBeInTheDocument()
        expect(screen.queryByRole('form', { name: 'Ajouter un article' })).not.toBeInTheDocument()
        expect(screen.queryByRole('group', { name: /^Retirer/ })).not.toBeInTheDocument()
      },
    )

    it('shows that the event does not exist when it disappeared', async () => {
      server.use(...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(menuItemAddRefused(404, ['EVENT_NOT_FOUND']), ...eventNotFound(villageFair.id))

      await addMenuItem(user)

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Événement introuvable',
        }),
      ).toBeInTheDocument()
    })

    it('sends the organizer to the login page when the session expired during a menu change', async () => {
      server.use(...menuWriteUnauthorized(), ...eventWithMenu(villageFair))
      const { user } = renderAppAt(eventPage)

      await addMenuItem(user)

      // The event page always holds an empty live region (role status): wait for the login page first.
      await screen.findByRole('heading', { name: 'Connexion organisateur' })
      expect(screen.getByRole('status')).toHaveTextContent('Votre session a expiré, reconnectez-vous')
      expect(currentPath()).toBe('/admin/login')
      expect(storedSessionToken()).toBeUndefined()
    })

    it('keeps the menu displayed and asks to reload the page when it cannot be read again', async () => {
      server.use(...eventWithMenu(villageFairWith([coffee])))
      const { user } = renderAppAt(eventPage)
      await findMenuRegion()
      server.use(...eventLoadFailsOnce(villageFair.id))

      await addMenuItem(user)

      expect(await within(menuRegion()).findByRole('alert')).toHaveTextContent(RELOAD_FAILED)
      expect(screen.getByRole('heading', { level: 1, name: 'Village fair' })).toBeInTheDocument()
      expect(menuItems()[0]).toHaveTextContent('Coffee')
    })
  })
})
