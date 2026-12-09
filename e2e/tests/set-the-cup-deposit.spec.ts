import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';

/**
 * UC3, set the cup deposit: whether the stand lends cups, then at which cup deposit.
 * Rules and examples: docs/use-cases/set-the-cup-deposit.md.
 * Rule permutations (a negative amount, the same amount again, an amount that is not one, a stand that already lends
 * cups or already lends none) and the refusals sent anyway (a change once the stand was opened or stopped lending cups
 * from another tab, an unknown event, a concurrent change) are proven by the use case and integration tests and by the
 * screen tests: here, one journey per user-facing behaviour, through the real stack.
 */
test.describe('SetTheCupDeposit', () => {
  async function anEventInPreparation(organizer: Organizer): Promise<string> {
    await organizer.isLoggedIn();
    return organizer.hasPreparedAnEvent({
      name: uniqueName('Village fair'),
      date: '2027-06-14',
      cashFloatCents: 15000,
      volunteerAccessCode: '4821',
    });
  }

  test('organizer sees that a new event lends no cups', async ({ page }) => {
    const organizer = new Organizer(page);
    let eventId = '';

    await given('an event that was just prepared', async () => {
      eventId = await anEventInPreparation(organizer);
    });

    await when('the organizer opens its page', async () => {
      await organizer.opensTheEventPage(eventId);
    });

    await then(page, 'the menu shows « Consigne gobelet : aucune », with its switch off and no « Modifier »', async () => {
      await organizer.seesThatTheStandLendsNoCups();
    });
  });

  test('organizer declares that the stand lends cups, sets the cup deposit, stops lending cups, then lends them again', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation whose stand lends no cups, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesThatTheStandLendsNoCups();
    });

    await when('the organizer declares that its stand lends cups', async () => {
      await organizer.declaresThatTheStandLendsCups();
    });

    await then(page, 'they read « Consigne gobelet enregistrée. » and « Consigne gobelet : 1,00 € », with its switch on and « Modifier »', async () => {
      await organizer.seesTheCupDepositConfirmed();
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });

    await and(page, 'it is stored: the page shows « Consigne gobelet : 1,00 € » once reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });

    await when('they set its cup deposit to « 2 », through « Modifier »', async () => {
      await organizer.setsTheCupDeposit('2');
    });

    await then(page, 'they read « Consigne gobelet enregistrée. » and « Consigne gobelet : 2,00 € »', async () => {
      await organizer.seesTheCupDepositConfirmed();
      await organizer.seesThatTheStandLendsCupsAt('2,00 €');
    });

    await and(page, 'it is still « 2,00 € » once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesThatTheStandLendsCupsAt('2,00 €');
    });

    await when('they declare that its stand lends no cups', async () => {
      await organizer.declaresThatTheStandLendsNoCups();
    });

    await then(page, 'they read « Consigne gobelet enregistrée. » and « Consigne gobelet : aucune », with its switch off and no « Modifier »', async () => {
      await organizer.seesTheCupDepositConfirmed();
      await organizer.seesThatTheStandLendsNoCups();
    });

    await and(page, 'it is still « aucune » once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesThatTheStandLendsNoCups();
    });

    await when('they declare that its stand lends cups again', async () => {
      await organizer.declaresThatTheStandLendsCups();
    });

    await then(page, 'the page shows « Consigne gobelet : 1,00 € »: the previous 2,00 € was not kept', async () => {
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });
  });

  test('organizer sees why a cup deposit of 0 is refused', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation with a cup deposit of 1,00 €, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.hasSetTheCupDeposit(eventId, 100);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });

    await when('the organizer sets its cup deposit to « 0 »', async () => {
      await organizer.triesToSetTheCupDeposit('0');
    });

    await then(page, 'it is refused with « La consigne doit être supérieure à 0,00 €. »', async () => {
      await organizer.seesTheCupDepositRefused('La consigne doit être supérieure à 0,00 €.');
    });

    await when('they cancel', async () => {
      await organizer.cancelsTheCupDepositChange();
    });

    await then(page, 'the cup deposit is unchanged: « Consigne gobelet : 1,00 € »', async () => {
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });

    await and(page, 'nothing was stored: it is still 1,00 € once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });
  });

  test('organizer can no longer change cup lending nor the cup deposit once the stand is open', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation with « Lemonade 25 cl » on its menu and a cup deposit of 1,00 €, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.hasAddedAnItemToTheMenu(eventId, { name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 });
      await organizer.hasSetTheCupDeposit(eventId, 100);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesThatTheStandLendsCupsAt('1,00 €');
    });

    await when('the organizer opens the stand', async () => {
      await organizer.opensTheStand();
    });

    await then(page, 'the page still shows « Consigne gobelet : 1,00 € », with neither its switch nor « Modifier »', async () => {
      await organizer.seesTheEventStatus('Ouverte');
      await organizer.seesTheCupDeposit('1,00 €');
      await organizer.cannotChangeTheCupDeposit();
    });

    await and(page, 'it is the same once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesTheCupDeposit('1,00 €');
      await organizer.cannotChangeTheCupDeposit();
    });
  });
});
