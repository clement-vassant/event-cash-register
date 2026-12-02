import { test } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { captureEvidence } from '../support/evidence';

/**
 * UC2, compose the menu. Acceptance criteria: docs/acceptance/uc2-compose-the-menu.md.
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

  test('A2.1 organizer adds an item to the menu', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given an event in preparation, with an empty menu, open on its page
    const eventId = await anEventInPreparation(organizer);
    await organizer.opensTheEventPage(eventId);
    await organizer.seesAnEmptyMenu();

    // When the organizer adds « Limonade 25 cl », Boissons, 2,00 €, served in a cup
    await organizer.addsAnItemToTheMenu(lemonade);

    // Then the item appears in Boissons, at 2,00 €, with the cup tag
    await organizer.seesTheMenu(['Limonade 25 cl']);
    await organizer.seesTheMenuItem({ ...lemonade, price: '2,00 €' });
    await captureEvidence(page, 'then the lemonade appears in Boissons at 2,00 € with the cup tag');
  });

  test('A2.2 organizer sees why an item is refused', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given an event in preparation whose menu holds « Limonade 25 cl », open on its page
    const eventId = await anEventInPreparation(organizer);
    await organizer.hasAddedAnItemToTheMenu(eventId, {
      name: 'Limonade 25 cl',
      category: 'DRINK',
      priceCents: 200,
      servedInCup: true,
    });
    await organizer.opensTheEventPage(eventId);
    await organizer.seesTheMenu(['Limonade 25 cl']);

    // When they add an item at 0,00 €
    await organizer.triesToAddAnItemToTheMenu({ name: 'Eau 50 cl', category: 'Boissons', price: '0,00', servedInCup: false });

    // Then the price is refused with its message, and the menu is unchanged
    await organizer.seesTheItemRefused('price', 'Le prix doit être supérieur à 0,00 €.');
    await organizer.seesTheMenu(['Limonade 25 cl']);
    await captureEvidence(page, 'then the item at 0,00 € is refused and the menu is unchanged');

    // When they add a second « Limonade 25 cl »
    await organizer.triesToAddAnItemToTheMenu(lemonade);

    // Then the name is refused with its message, and the menu is unchanged
    await organizer.seesTheItemRefused('name', 'Un article porte déjà ce nom sur la carte.');
    await organizer.seesTheMenu(['Limonade 25 cl']);
    await captureEvidence(page, 'then the second lemonade is refused and the menu is unchanged');

    // And nothing was stored: the menu is the same once the page is reloaded
    await organizer.reloadsTheEventPage();
    await organizer.seesTheMenu(['Limonade 25 cl']);
    await organizer.seesTheMenuItem({ ...lemonade, price: '2,00 €' });
    await captureEvidence(page, 'then after reloading the menu still holds only the lemonade');
  });

  test('A2.3 organizer revises an item (Café crème, Crêpe sucre/beurre) and removes an item', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given an event in preparation whose menu holds « Cafe creme » and « Limonade 25 cl », open on its page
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

    // When they correct « Cafe creme » into « Café crème » at 2,50 €
    await organizer.revisesAMenuItem('Cafe creme', {
      name: 'Café crème',
      category: 'Boissons',
      price: '2,50',
      servedInCup: false,
    });
    // And add « Crêpe sucre/beurre »
    await organizer.addsAnItemToTheMenu({
      name: 'Crêpe sucre/beurre',
      category: 'Nourriture',
      price: '3,00',
      servedInCup: false,
    });
    // And remove the lemonade
    await organizer.removesAMenuItem('Limonade 25 cl');

    // Then the menu shows these names as typed, accents and « / » kept, and no longer the lemonade
    await organizer.seesTheMenu(['Café crème', 'Crêpe sucre/beurre']);
    await organizer.seesTheMenuItem({ name: 'Café crème', category: 'Boissons', price: '2,50 €', servedInCup: false });
    await organizer.seesTheMenuItem({ name: 'Crêpe sucre/beurre', category: 'Nourriture', price: '3,00 €', servedInCup: false });
    await organizer.noLongerSeesTheMenuItem('Limonade 25 cl');
    await captureEvidence(page, 'then the menu shows Café crème and Crêpe sucre/beurre, without the lemonade');

    // When they reload the page
    await organizer.reloadsTheEventPage();

    // Then the menu is the same: the changes are stored
    await organizer.seesTheMenu(['Café crème', 'Crêpe sucre/beurre']);
    await organizer.seesTheMenuItem({ name: 'Café crème', category: 'Boissons', price: '2,50 €', servedInCup: false });
    await organizer.seesTheMenuItem({ name: 'Crêpe sucre/beurre', category: 'Nourriture', price: '3,00 €', servedInCup: false });
    await organizer.noLongerSeesTheMenuItem('Limonade 25 cl');
    await captureEvidence(page, 'then after reloading the menu still shows Café crème and Crêpe sucre/beurre, without the lemonade');
  });

  test.fixme('A2.4 organizer marks an item sold out during service', async () => {
    // Pending: needs UC4 (open the stand) and the sales screen, neither built yet. See e2e/coverage.md.
  });
});
