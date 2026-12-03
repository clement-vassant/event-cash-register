import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';

/**
 * UC3, set the cup deposit. Expected behaviours: docs/use-cases.md (UC3).
 * Rule permutations (a single cent, the same amount again, every negative amount, unknown event, concurrent change)
 * are proven by the use case tests: here, one journey per user-facing behaviour, through the real stack.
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

  test('organizer sees that a new event does not lend cups', async ({ page }) => {
    const organizer = new Organizer(page);
    let eventId = '';

    await given('a new event in preparation', async () => {
      eventId = await anEventInPreparation(organizer);
    });

    await when('the organizer opens its page', async () => {
      await organizer.opensTheEventPage(eventId);
    });

    await then(page, 'the menu shows « Consigne gobelet : aucune », with « Modifier »', async () => {
      await organizer.seesTheCupDeposit('aucune');
      await organizer.canChangeTheCupDeposit();
    });
  });

  test('organizer sets the cup deposit, changes it, then stops lending cups', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation with no cup deposit, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesTheCupDeposit('aucune');
    });

    await when('the organizer sets the cup deposit to « 1,00 »', async () => {
      await organizer.setsTheCupDeposit('1,00');
    });

    await then(page, 'the screen confirms « Consigne gobelet enregistrée. » and shows « Consigne gobelet : 1,00 € »', async () => {
      await organizer.seesTheCupDepositConfirmed();
      await organizer.seesTheCupDeposit('1,00 €');
    });

    await and(page, 'the cup deposit is stored: it is the same once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesTheCupDeposit('1,00 €');
    });

    await when('they set it to « 2 »', async () => {
      await organizer.setsTheCupDeposit('2');
    });

    await then(page, 'the page shows « Consigne gobelet : 2,00 € »', async () => {
      await organizer.seesTheCupDeposit('2,00 €');
    });

    await when('they set it to « 0 »', async () => {
      await organizer.setsTheCupDeposit('0');
    });

    await then(page, 'the stand no longer lends cups: the page shows « Consigne gobelet : aucune »', async () => {
      await organizer.seesTheCupDeposit('aucune');
    });

    await and(page, 'it is still « aucune » once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesTheCupDeposit('aucune');
    });
  });

  test('organizer sees why a negative cup deposit is refused', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('an event in preparation with a cup deposit of 1,00 €, open on its page', async () => {
      const eventId = await anEventInPreparation(organizer);
      await organizer.hasSetTheCupDeposit(eventId, 100);
      await organizer.opensTheEventPage(eventId);
      await organizer.seesTheCupDeposit('1,00 €');
    });

    await when('the organizer sets the cup deposit to « -1,00 »', async () => {
      await organizer.triesToSetTheCupDeposit('-1,00');
    });

    await then(page, 'it is refused with « La consigne ne peut pas être négative. »', async () => {
      await organizer.seesTheCupDepositRefused('La consigne ne peut pas être négative.');
    });

    await when('they cancel', async () => {
      await organizer.cancelsTheCupDepositChange();
    });

    await then(page, 'the cup deposit is unchanged: « Consigne gobelet : 1,00 € »', async () => {
      await organizer.seesTheCupDeposit('1,00 €');
    });

    await and(page, 'nothing was stored: it is still 1,00 € once the page is reloaded', async () => {
      await organizer.reloadsTheEventPage();
      await organizer.seesTheCupDeposit('1,00 €');
    });
  });

  // Needs OpenTheStand (UC4): only an event that left the preparation stops offering SET_THE_CUP_DEPOSIT.
  test.fixme('organizer cannot change the cup deposit once the event no longer offers it', async () => {});
});
