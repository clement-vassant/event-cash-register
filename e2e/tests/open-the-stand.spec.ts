import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';

/**
 * UC4, open the stand. Rules and examples: docs/use-cases/open-the-stand.md.
 * The refusals sent anyway (a second opening from another tab, a menu or cup deposit change on an open event, an
 * empty menu, an unknown event, a concurrent change) are proven by the use case and integration tests and by the
 * screen tests: here, one journey per user-facing behaviour, through the real stack.
 */
test.describe('OpenTheStand', () => {
  const villageFair = { date: '2027-06-14', cashFloatCents: 15000, volunteerAccessCode: '4821' } as const;

  async function anEventInPreparation(organizer: Organizer): Promise<string> {
    await organizer.isLoggedIn();
    return organizer.hasPreparedAnEvent({ name: uniqueName('Village fair'), ...villageFair });
  }

  async function withLemonadeOnItsMenu(organizer: Organizer, eventId: string): Promise<void> {
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 });
  }

  test('organizer opens the stand: the menu is frozen and the cash register is shared', async ({ page }) => {
    const organizer = new Organizer(page);
    let eventId = '';

    await given('an event in preparation with « Lemonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €, and a cup deposit of 1,00 €, open on its page', async () => {
      eventId = await anEventInPreparation(organizer);
      await withLemonadeOnItsMenu(organizer, eventId);
      await organizer.hasAddedAnItemToTheMenu(eventId, { name: 'Crêpe', category: 'FOOD', priceCents: 250 });
      await organizer.hasSetTheCupDeposit(eventId, 100);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesTheEventStatus('En préparation');
      await organizer.canOpenTheStand();
      await organizer.seesNoWayToShareTheCashRegister();
    });

    await when('the organizer clicks « Ouvrir la buvette » and confirms with « Ouvrir »', async () => {
      await organizer.opensTheStand();
    });

    await then(page, 'the page says « La buvette est ouverte. » and shows « Ouverte »', async () => {
      await organizer.seesTheStandOpened();
      await organizer.seesTheEventStatus('Ouverte');
    });

    await and(page, 'the menu still shows « Lemonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €, and « Consigne gobelet : 1,00 € »', async () => {
      await organizer.seesTheMenu(['Lemonade 25 cl', 'Crêpe']);
      await organizer.seesTheMenuItem({ name: 'Lemonade 25 cl', category: 'Boissons', price: '2,00 €' });
      await organizer.seesTheMenuItem({ name: 'Crêpe', category: 'Nourriture', price: '2,50 €' });
      await organizer.seesTheCupDeposit('1,00 €');
    });

    await and(page, 'the menu is frozen: neither « Ajouter un article », « Modifier » nor « Retirer »', async () => {
      await organizer.seesTheMenuFrozen();
    });

    await and(page, '« Partager la caisse aux bénévoles » shows the QR code, the link and the code 4821', async () => {
      await organizer.seesHowToShareTheCashRegister(eventId, '4821');
    });

    await when('they reload the page', async () => {
      await organizer.reloadsTheEventPage();
    });

    await then(page, 'the stand is still open, with the same frozen menu: the opening is stored', async () => {
      await organizer.seesTheEventStatus('Ouverte');
      await organizer.seesTheMenu(['Lemonade 25 cl', 'Crêpe']);
      await organizer.seesTheCupDeposit('1,00 €');
      await organizer.seesTheMenuFrozen();
      await organizer.seesHowToShareTheCashRegister(eventId, '4821');
    });

    await when('they follow the shared link', async () => {
      await organizer.followsTheCashRegisterLink();
    });

    await then(page, 'it leads to the volunteer cash register, « Caisse bénévoles », which asks for the « Code d\'accès »', async () => {
      await organizer.landsOnTheVolunteerCashRegister();
    });
  });

  test('organizer cancels opening the stand', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation with « Lemonade 25 cl » on its menu, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await withLemonadeOnItsMenu(organizer, eventId);
      await organizer.opensTheEventPage(eventId);
      await organizer.canOpenTheStand();
    });

    await when('the organizer clicks « Ouvrir la buvette », then « Annuler »', async () => {
      await organizer.cancelsOpeningTheStand();
    });

    await then(page, 'the page still shows « En préparation » and still offers « Ouvrir la buvette »', async () => {
      await organizer.seesTheEventStatus('En préparation');
      await organizer.canOpenTheStand();
      await organizer.seesNoWayToShareTheCashRegister();
    });

    await and(page, 'nothing was stored: it is still « En préparation » once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesTheEventStatus('En préparation');
      await organizer.canOpenTheStand();
    });
  });

  test('organizer cannot open the stand of an event with an empty menu, and reads why', async ({ page }) => {
    const organizer = new Organizer(page);
    let eventId = '';

    await given('an event in preparation with an empty menu', async () => {
      eventId = await anEventInPreparation(organizer);
    });

    await when('the organizer opens its page', async () => {
      await organizer.opensTheEventPage(eventId);
    });

    await then(page, 'there is no « Ouvrir la buvette », and they read « Ajoutez au moins un article pour ouvrir la buvette. »', async () => {
      await organizer.seesAnEmptyMenu();
      await organizer.cannotOpenTheStand('Ajoutez au moins un article pour ouvrir la buvette.');
    });
  });

  test('volunteer who scans the QR code of an open stand is asked for the volunteer access code @volunteer', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteer = new Volunteer(page);
    let cashRegisterPath = '';

    await given('the organizer has opened the stand of an event and shares its QR code', async () => {
      const eventId = await organizer.hasPreparedAnEventInAnEarlierSession({
        name: uniqueName('Village fair'),
        ...villageFair,
      });
      await withLemonadeOnItsMenu(organizer, eventId);
      await organizer.hasOpenedTheStand(eventId);
      cashRegisterPath = await organizer.sharesTheCashRegisterLink(eventId);
    });

    await when('a volunteer, not logged in, scans it with their phone', async () => {
      await volunteer.scansTheCashRegisterQrCode(cashRegisterPath);
    });

    await then(page, 'they land on « Caisse bénévoles », which asks for the « Code d\'accès »', async () => {
      await volunteer.isAskedForTheAccessCode();
    });
  });
});
