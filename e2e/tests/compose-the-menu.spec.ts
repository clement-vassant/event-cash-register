import { test } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * UC2, compose the menu. Expected behaviours: docs/use-cases.md (UC2).
 * Every rule permutation (name length, case-insensitive duplicates, every invalid price...) is proven by
 * AddAMenuItemTest, ReviseAMenuItemTest and RemoveAMenuItemTest: here, one journey per criterion, through the real stack.
 */
test.describe('ComposeTheMenu', () => {
  const lemonade = { name: 'Limonade 25 cl', category: 'Boissons', price: '2,00', servedInCup: true } as const;

  async function anEventInPreparation(organizer: Organizer): Promise<string> {
    await organizer.isLoggedIn();
    return organizer.hasPreparedAnEvent({
      name: uniqueName('Fête du village'),
      date: '2027-06-14',
      cashFloatCents: 15000,
      volunteerAccessCode: '4821',
    });
  }

  test('organizer adds an item to the menu', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation, with an empty menu, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesAnEmptyMenu();
    });

    await when('the organizer adds « Limonade 25 cl », Boissons, 2,00 €, served in a cup', async () => {
      await organizer.addsAnItemToTheMenu(lemonade);
    });

    await then(page, 'the item appears in Boissons, at 2,00 €, with the cup tag', async () => {
      await organizer.seesTheMenu(['Limonade 25 cl']);
      await organizer.seesTheMenuItem({ ...lemonade, price: '2,00 €' });
    });
  });

  test('organizer sees why an item is refused', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation whose menu holds « Limonade 25 cl », open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.hasAddedAnItemToTheMenu(eventId, {
        name: 'Limonade 25 cl',
        category: 'DRINK',
        priceCents: 200,
        servedInCup: true,
      });
      await organizer.opensTheEventPage(eventId);
      await organizer.seesTheMenu(['Limonade 25 cl']);
    });

    await when('they add an item at 0,00 €', async () => {
      await organizer.triesToAddAnItemToTheMenu({ name: 'Eau 50 cl', category: 'Boissons', price: '0,00', servedInCup: false });
    });

    await then(page, 'the price is refused with its message, and the menu is unchanged', async () => {
      await organizer.seesTheItemRefused('price', 'Le prix doit être supérieur à 0,00 €.');
      await organizer.seesTheMenu(['Limonade 25 cl']);
    });

    await when('they add a second « Limonade 25 cl »', async () => {
      await organizer.triesToAddAnItemToTheMenu(lemonade);
    });

    await then(page, 'the name is refused with its message, and the menu is unchanged', async () => {
      await organizer.seesTheItemRefused('name', 'Un article porte déjà ce nom sur la carte.');
      await organizer.seesTheMenu(['Limonade 25 cl']);
    });

    await and(page, 'nothing was stored: the menu is the same once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesTheMenu(['Limonade 25 cl']);
      await organizer.seesTheMenuItem({ ...lemonade, price: '2,00 €' });
    });
  });

  test('organizer revises an item (Café crème, Crêpe sucre/beurre) and removes an item', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation whose menu holds « Cafe creme » and « Limonade 25 cl », open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.hasAddedAnItemToTheMenu(eventId, {
        name: 'Cafe creme',
        category: 'DRINK',
        priceCents: 200,
        servedInCup: false,
      });
      await organizer.hasAddedAnItemToTheMenu(eventId, {
        name: 'Limonade 25 cl',
        category: 'DRINK',
        priceCents: 200,
        servedInCup: true,
      });
      await organizer.opensTheEventPage(eventId);
      await organizer.seesTheMenu(['Cafe creme', 'Limonade 25 cl']);
    });

    await when('they correct « Cafe creme » into « Café crème » at 2,50 €, add « Crêpe sucre/beurre » and remove the lemonade', async () => {
      await organizer.revisesAMenuItem('Cafe creme', {
        name: 'Café crème',
        category: 'Boissons',
        price: '2,50',
        servedInCup: false,
      });
      await organizer.addsAnItemToTheMenu({
        name: 'Crêpe sucre/beurre',
        category: 'Nourriture',
        price: '3,00',
        servedInCup: false,
      });
      await organizer.removesAMenuItem('Limonade 25 cl');
    });

    await then(page, 'the menu shows these names as typed, accents and « / » kept, and no longer the lemonade', async () => {
      await organizer.seesTheMenu(['Café crème', 'Crêpe sucre/beurre']);
      await organizer.seesTheMenuItem({ name: 'Café crème', category: 'Boissons', price: '2,50 €', servedInCup: false });
      await organizer.seesTheMenuItem({ name: 'Crêpe sucre/beurre', category: 'Nourriture', price: '3,00 €', servedInCup: false });
      await organizer.noLongerSeesTheMenuItem('Limonade 25 cl');
    });

    await when('they reload the page', async () => {
      await organizer.reloadsTheEventPage();
    });

    await then(page, 'the menu is the same: the changes are stored', async () => {
      await organizer.seesTheMenu(['Café crème', 'Crêpe sucre/beurre']);
      await organizer.seesTheMenuItem({ name: 'Café crème', category: 'Boissons', price: '2,50 €', servedInCup: false });
      await organizer.seesTheMenuItem({ name: 'Crêpe sucre/beurre', category: 'Nourriture', price: '3,00 €', servedInCup: false });
      await organizer.noLongerSeesTheMenuItem('Limonade 25 cl');
    });
  });
});
