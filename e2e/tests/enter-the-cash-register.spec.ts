import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { testWithTheOrganizerLaptop as test } from '../support/browser/organizerLaptop';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * Enter the cash register. Rules and examples: docs/use-cases/enter-the-cash-register.md.
 * The code that starts with a zero, the malformed code, the code of another open stand, the unknown event, the
 * limits on wrong codes, the expired or foreign sessions and the organizer's figures kept from the cash register
 * are proven by the use case and integration tests and by the screen tests: here, the journey of a volunteer
 * who joins an open stand, and the refusal of a stand still in preparation, through the real stack.
 */
test.describe('EnterTheCashRegister', () => {
  const villageFair = { date: '2027-06-14', cashFloatCents: 15000, volunteerAccessCode: '4821' } as const;

  test('volunteer enters the cash register of an open stand with its access code, and stays in after a reload @volunteer', async ({
    page,
    organizerPage,
  }) => {
    const organizer = new Organizer(organizerPage);
    const volunteer = new Volunteer(page);
    const eventName = uniqueName('Village fair');
    let cashRegisterLink = '';

    await given('the organizer, on their laptop, has opened the stand of « Village fair » with « Lemonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €, and the volunteer access code 4821, and shares the link of its cash register', async () => {
      await organizer.isLoggedIn();
      const eventId = await organizer.hasPreparedAnEvent({ name: eventName, ...villageFair });
      await organizer.hasAddedAnItemToTheMenu(eventId, { name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 });
      await organizer.hasAddedAnItemToTheMenu(eventId, { name: 'Crêpe', category: 'FOOD', priceCents: 250 });
      await organizer.opensTheEventPage(eventId);
      await organizer.opensTheStand();
      cashRegisterLink = await organizer.readsTheSharedCashRegisterLink();
    });

    await when('a volunteer follows that link on their phone', async () => {
      await volunteer.scansTheCashRegisterQrCode(cashRegisterLink);
    });

    await then(page, 'they are asked for the « Code d\'accès » on « Caisse bénévoles »', async () => {
      await volunteer.isAskedForTheAccessCode();
    });

    await when('they enter the cash register with 1234', async () => {
      await volunteer.entersTheCashRegisterWith('1234');
    });

    await then(page, 'they read « Code incorrect. » and the field is emptied', async () => {
      await volunteer.isToldTheCodeIsWrong();
    });

    await when('they enter the cash register with 4821', async () => {
      await volunteer.entersTheCashRegisterWith('4821');
    });

    await then(page, 'they are in the cash register of « Village fair »', async () => {
      await volunteer.isInTheCashRegisterOf(eventName);
    });

    await and(page, 'they read « Lemonade 25 cl » at « 2,00 € », then « Crêpe » at « 2,50 € »', async () => {
      await volunteer.seesTheMenu([
        { name: 'Lemonade 25 cl', price: '2,00 €' },
        { name: 'Crêpe', price: '2,50 €' },
      ]);
    });

    await when('they come back to the cash register by reloading the page', async () => {
      await volunteer.comesBackToTheCashRegister();
    });

    await then(page, 'they are still in the cash register of « Village fair », without typing the code', async () => {
      await volunteer.isInTheCashRegisterOf(eventName);
      await volunteer.seesTheMenu([
        { name: 'Lemonade 25 cl', price: '2,00 €' },
        { name: 'Crêpe', price: '2,50 €' },
      ]);
    });
  });

  test('volunteer cannot enter the cash register of an event still in preparation @volunteer', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteer = new Volunteer(page);

    await given('« Village fair » is in preparation, with the volunteer access code 4821, and a volunteer has the link of its cash register', async () => {
      const eventId = await organizer.hasPreparedAnEventInAnEarlierSession({
        name: uniqueName('Village fair'),
        ...villageFair,
      });
      await volunteer.followsTheCashRegisterLinkOf(eventId);
      await volunteer.isAskedForTheAccessCode();
    });

    await when('they enter its cash register with 4821', async () => {
      await volunteer.entersTheCashRegisterWith('4821');
    });

    await then(page, 'they read « La buvette n\'est pas encore ouverte. » and are still asked for the code', async () => {
      await volunteer.isToldTheStandIsNotOpenYet();
      await volunteer.isAskedForTheAccessCode();
    });
  });
});
