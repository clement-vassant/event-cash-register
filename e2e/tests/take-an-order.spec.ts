import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { testWithASecondVolunteerPhone as test } from '../support/browser/secondVolunteerPhone';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * Take an order. Rules and examples: docs/use-cases/take-an-order.md.
 * The item of another menu, an item at 0, a negative number of cups, cups on a stand that lends none, the lines in
 * the order of the menu whatever the order they were added in, an event in preparation or unknown, and a server that
 * cannot be reached are proven by the use case and integration tests and by the screen tests: here, the journeys of
 * a volunteer who composes orders at the counter, through the real stack.
 */
test.describe('TakeAnOrder', () => {
  const accessCode = '4821';
  const lemonade = 'Lemonade 25 cl';
  const crepe = 'Crêpe';

  /**
   * The organizer opened the stand earlier, from their own laptop: the phone holds no organizer session.
   * Returns the name of the event and the link of its cash register.
   */
  async function anOpenStand(organizer: Organizer, cupDepositCents: number | 'no cups'): Promise<{ eventName: string; link: string }> {
    const eventName = uniqueName('Village fair');
    const eventId = await organizer.hasPreparedAnEventInAnEarlierSession({
      name: eventName,
      date: '2027-06-14',
      cashFloatCents: 15000,
      volunteerAccessCode: accessCode,
    });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: lemonade, category: 'DRINK', priceCents: 200 });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: crepe, category: 'FOOD', priceCents: 250 });
    if (cupDepositCents !== 'no cups') await organizer.hasSetTheCupDeposit(eventId, cupDepositCents);
    await organizer.hasOpenedTheStand(eventId);
    return { eventName, link: await organizer.sharesTheCashRegisterLink(eventId) };
  }

  test('volunteer composes an order of items and cups and reads its total @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`the stand of « Village fair » is open with « ${lemonade} » at 2,00 €, then « ${crepe} » at 2,50 €, a cup deposit of 1,00 €, and a volunteer is in its cash register`, async () => {
      const stand = await anOpenStand(new Organizer(page), 100);
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
    });

    await then(page, 'they read « Consigne gobelet : 1,00 € », a new order takes no cups and reads « Total : 0,00 € »', async () => {
      await volunteer.seesTheCupDeposit('1,00 €');
      await volunteer.seesTheOrderHasCups(0);
      await volunteer.readsTheTotal('0,00 €');
    });

    await when(`the volunteer adds « ${lemonade} » twice and « ${crepe} » once to the order`, async () => {
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.addsToTheOrder(crepe);
    });

    await then(page, `the order holds 2 « ${lemonade} », for « 4,00 € », and 1 « ${crepe} », for « 2,50 € »`, async () => {
      await volunteer.readsTheTotal('6,50 €');
      await volunteer.seesTheOrderHoldsOnly([
        { name: lemonade, quantity: 2 },
        { name: crepe, quantity: 1 },
      ]);
      await volunteer.seesTheOrderHolds({ name: lemonade, quantity: 2, amount: '4,00 €' });
      await volunteer.seesTheOrderHolds({ name: crepe, quantity: 1, amount: '2,50 €' });
    });

    await when('they set the cups of the order to 2', async () => {
      await volunteer.setsTheCupsOfTheOrderTo(2);
    });

    await then(page, 'they read « Total : 8,50 € »', async () => {
      await volunteer.readsTheTotal('8,50 €');
      await volunteer.seesTheOrderHasCups(2);
    });

    await when(`they take one « ${crepe} » off the order`, async () => {
      await volunteer.takesOneOffTheOrder(crepe);
    });

    await then(page, `the order holds only 2 « ${lemonade} » and 2 cups: « Total : 6,00 € »`, async () => {
      await volunteer.readsTheTotal('6,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.seesTheOrderHasCups(2);
    });
  });

  test('volunteer clears the order only once confirmed @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand whose order holds 2 « ${lemonade} » and 2 cups`, async () => {
      const stand = await anOpenStand(new Organizer(page), 100);
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.setsTheCupsOfTheOrderTo(2);
      await volunteer.readsTheTotal('6,00 €');
    });

    await when('the volunteer clears the order but cancels', async () => {
      await volunteer.clearsTheOrderButCancels();
    });

    await then(page, `the order still holds 2 « ${lemonade} » and 2 cups`, async () => {
      await volunteer.isNoLongerAskedToClearTheOrder();
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.seesTheOrderHasCups(2);
      await volunteer.readsTheTotal('6,00 €');
    });

    await when('they clear the order and confirm', async () => {
      await volunteer.clearsTheOrder();
    });

    await then(page, 'they read « Commande vide » and « Total : 0,00 € »', async () => {
      await volunteer.seesAnEmptyOrder();
      await volunteer.readsTheTotal('0,00 €');
    });

    await and(page, 'the order has 0 cups, ready for the next customer', async () => {
      await volunteer.seesTheOrderHasCups(0);
    });
  });

  test('volunteer finds the order in progress after a reload of the page @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand whose order holds 2 « ${lemonade} »`, async () => {
      const stand = await anOpenStand(new Organizer(page), 100);
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.readsTheTotal('4,00 €');
    });

    await when('the volunteer comes back to the cash register by reloading the page', async () => {
      await volunteer.comesBackToTheCashRegister();
    });

    await then(page, `the order still holds 2 « ${lemonade} », for « Total : 4,00 € »`, async () => {
      await volunteer.readsTheTotal('4,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.seesTheOrderHasCups(0);
    });

    await and(page, 'they still read « Consigne gobelet : 1,00 € »', async () => {
      await volunteer.seesTheCupDeposit('1,00 €');
    });
  });

  test('volunteer takes an order on a stand that lends no cups @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given('a volunteer in the cash register of an open stand that lends no cups', async () => {
      const stand = await anOpenStand(new Organizer(page), 'no cups');
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
    });

    await when(`the volunteer adds « ${lemonade} » to the order`, async () => {
      await volunteer.addsToTheOrder(lemonade);
    });

    await then(page, `the order holds 1 « ${lemonade} »: « Total : 2,00 € »`, async () => {
      await volunteer.readsTheTotal('2,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 1 }]);
    });

    await and(page, 'they read neither « Gobelets » nor « Consigne gobelet »', async () => {
      await volunteer.seesNoCups();
    });
  });

  test('two volunteers take two orders at once, each on their own phone @volunteer', async ({
    page,
    secondPhonePage,
  }) => {
    const lea = new Volunteer(page);
    const tom = new Volunteer(secondPhonePage);

    await given(`Léa and Tom are both in the cash register of an open stand, and Léa's order holds 2 « ${lemonade} »`, async () => {
      const stand = await anOpenStand(new Organizer(page), 100);
      await lea.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await tom.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await lea.addsToTheOrder(lemonade, 2);
      await lea.readsTheTotal('4,00 €');
    });

    await when(`Tom adds « ${crepe} » to their order`, async () => {
      await tom.addsToTheOrder(crepe);
    });

    await then(secondPhonePage, `Tom's order holds only 1 « ${crepe} »: « Total : 2,50 € »`, async () => {
      await tom.readsTheTotal('2,50 €');
      await tom.seesTheOrderHoldsOnly([{ name: crepe, quantity: 1 }]);
    });

    await and(page, `Léa's order still holds 2 « ${lemonade} »: « Total : 4,00 € »`, async () => {
      await lea.readsTheTotal('4,00 €');
      await lea.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
    });
  });
});
