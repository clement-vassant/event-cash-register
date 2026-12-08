import { expect } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { testWithASecondVolunteerPhone as test } from '../support/browser/secondVolunteerPhone';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * Pay an order. Rules and examples: docs/use-cases/pay-an-order.md.
 * The time a sale keeps, the names and prices it keeps, the empty order refused by the API, cups without any item, a
 * sale id already recorded for another order and an item of another menu are proven by the use case and integration
 * tests and by the screen tests. Nothing in the API reads sales back yet: that a sale is recorded is read from what the
 * API answered the phone. Here, the journeys of volunteers who have orders paid at the counter, through the real stack.
 */
const accessCode = '4821';
const lemonade = 'Lemonade 25 cl';
const crepe = 'Crêpe';

/**
 * The organizer opened the stand earlier, from their own laptop, with a cup deposit of 1,00 €: the phone holds no
 * organizer session. Returns the name of the event and the link of its cash register.
 */
async function anOpenStand(organizer: Organizer): Promise<{ eventName: string; link: string }> {
  const eventName = uniqueName('Village fair');
  const eventId = await organizer.hasPreparedAnEventInAnEarlierSession({
    name: eventName,
    date: '2027-06-14',
    cashFloatCents: 15000,
    volunteerAccessCode: accessCode,
  });
  await organizer.hasAddedAnItemToTheMenu(eventId, { name: lemonade, category: 'DRINK', priceCents: 200 });
  await organizer.hasAddedAnItemToTheMenu(eventId, { name: crepe, category: 'FOOD', priceCents: 250 });
  await organizer.hasSetTheCupDeposit(eventId, 100);
  await organizer.hasOpenedTheStand(eventId);
  return { eventName, link: await organizer.sharesTheCashRegisterLink(eventId) };
}

/** 2 « Lemonade 25 cl », 1 « Crêpe » and 2 cups at 1,00 €: 8,50 €. */
async function composesTheOrderOfEightFifty(volunteer: Volunteer): Promise<void> {
  await volunteer.addsToTheOrder(lemonade, 2);
  await volunteer.addsToTheOrder(crepe);
  await volunteer.setsTheCupsOfTheOrderTo(2);
  await volunteer.readsTheTotal('8,50 €');
}

test.describe('PayAnOrderInCash', () => {
  test('volunteer has an order paid in cash, which is recorded as a sale, and starts a new order @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`the stand of « Village fair » is open with « ${lemonade} » at 2,00 €, « ${crepe} » at 2,50 € and a cup deposit of 1,00 €, and the order of a volunteer holds 2 « ${lemonade} », 1 « ${crepe} » and 2 cups`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await composesTheOrderOfEightFifty(volunteer);
    });

    await when('the volunteer has the order paid in cash', async () => {
      await volunteer.hasTheOrderPaidInCash();
    });

    await then(page, 'they read « Vente enregistrée » and « Commande vide »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.seesAnEmptyOrder();
      await volunteer.seesTheOrderHasCups(0);
    });

    await and(page, 'a sale of 8,50 € paid in cash is recorded for « Village fair »', async () => {
      await volunteer.hasRecordedASale({ totalCents: 850, paymentMethod: 'CASH' });
    });

    await when(`they add « ${crepe} » to a new order`, async () => {
      await volunteer.addsToTheOrder(crepe);
    });

    await then(page, 'they no longer read « Vente enregistrée »', async () => {
      await volunteer.readsTheTotal('2,50 €');
      await volunteer.noLongerReadsThatTheSaleIsRecorded();
    });
  });

  test('volunteer is offered cash and card only once the order holds something @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand whose order holds 1 « ${crepe} »`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(crepe);
      await volunteer.readsTheTotal('2,50 €');
    });

    await then(page, 'they read « Espèces » and « Carte »', async () => {
      await volunteer.isOfferedCashAndCard();
    });

    await when(`the volunteer takes one « ${crepe} » off the order`, async () => {
      await volunteer.takesOneOffTheOrder(crepe);
    });

    await then(page, 'they read neither « Espèces » nor « Carte »', async () => {
      await volunteer.seesAnEmptyOrder();
      await volunteer.isOfferedNoPayment();
    });
  });

  test('the answer of a cash payment is lost, and paying again records only one sale @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand whose order holds 2 « ${lemonade} », on a phone that will lose the answer of its next payment`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.readsTheTotal('4,00 €');
      await volunteer.losesTheAnswerOfTheNextPayment();
    });

    await when('the volunteer has the order paid in cash, and its sale is recorded but the answer never reaches the phone', async () => {
      await volunteer.hasTheOrderPaidInCash();
    });

    await then(page, 'they read « Impossible de joindre le serveur. La vente n\'est peut-être pas enregistrée : réessayez. »', async () => {
      await volunteer.isToldTheSaleMayNotBeRecorded();
    });

    await and(page, `the order still holds 2 « ${lemonade} »`, async () => {
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.readsTheTotal('4,00 €');
    });

    await when('they have the order paid again with « Réessayer »', async () => {
      await volunteer.hasTheOrderPaidAgain();
    });

    await then(page, 'they read « Vente enregistrée » and « Commande vide »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.seesAnEmptyOrder();
    });

    await and(page, 'only one sale of 4,00 € paid in cash is recorded: both payments were that same sale', async () => {
      await volunteer.hasRecordedOnlyOneSale({ totalCents: 400, paymentMethod: 'CASH' });
    });
  });

  test('Léa and Tom have an order paid in cash at the same time, each on their own phone @volunteer', async ({
    page,
    secondPhonePage,
  }) => {
    const lea = new Volunteer(page);
    const tom = new Volunteer(secondPhonePage);

    await given(`Léa and Tom are in the cash register of an open stand, Léa's order holds 2 « ${lemonade} » and Tom's 1 « ${crepe} »`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await lea.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await tom.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await lea.addsToTheOrder(lemonade, 2);
      await lea.readsTheTotal('4,00 €');
      await tom.addsToTheOrder(crepe);
      await tom.readsTheTotal('2,50 €');
    });

    await when('both have their order paid in cash at the same time', async () => {
      await Promise.all([lea.hasTheOrderPaidInCash(), tom.hasTheOrderPaidInCash()]);
    });

    await then(page, 'Léa reads « Vente enregistrée » and « Commande vide »', async () => {
      await lea.readsThatTheSaleIsRecorded();
      await lea.seesAnEmptyOrder();
    });

    await and(secondPhonePage, 'Tom reads « Vente enregistrée » and « Commande vide »', async () => {
      await tom.readsThatTheSaleIsRecorded();
      await tom.seesAnEmptyOrder();
    });

    await and(page, '« Village fair » has two sales: one of 4,00 € and one of 2,50 €, both paid in cash', async () => {
      const leasSale = await lea.hasRecordedASale({ totalCents: 400, paymentMethod: 'CASH' });
      const tomsSale = await tom.hasRecordedASale({ totalCents: 250, paymentMethod: 'CASH' });
      expect(leasSale.id).not.toBe(tomsSale.id);
    });
  });
});

test.describe('PayAnOrderByCard', () => {
  test('volunteer types the amount on the payment terminal, cancels, then has the order paid by card @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand whose order holds 2 « ${lemonade} », 1 « ${crepe} » and 2 cups`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await composesTheOrderOfEightFifty(volunteer);
    });

    await when('the volunteer chooses the card for the order', async () => {
      await volunteer.choosesTheCardForTheOrder();
    });

    await then(page, 'they read « Saisissez 8,50 € sur le terminal de paiement »', async () => {
      await volunteer.readsTheAmountToTypeOnThePaymentTerminal('8,50 €');
    });

    await when('the terminal refuses the card and they cancel', async () => {
      await volunteer.cancelsTheCardPayment();
    });

    await then(page, `the order still holds 2 « ${lemonade} », 1 « ${crepe} » and 2 cups, for « Total : 8,50 € »`, async () => {
      await volunteer.isOfferedCashAndCard();
      await volunteer.seesTheOrderHoldsOnly([
        { name: lemonade, quantity: 2 },
        { name: crepe, quantity: 1 },
      ]);
      await volunteer.seesTheOrderHasCups(2);
      await volunteer.readsTheTotal('8,50 €');
    });

    await and(page, 'no sale is recorded', async () => {
      volunteer.hasRecordedNoSale();
    });

    await when('they choose the card again, and confirm the terminal accepted the payment', async () => {
      await volunteer.choosesTheCardForTheOrder();
      await volunteer.readsTheAmountToTypeOnThePaymentTerminal('8,50 €');
      await volunteer.confirmsThePaymentWasAccepted();
    });

    await then(page, 'they read « Vente enregistrée » and « Commande vide »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.seesAnEmptyOrder();
    });

    await and(page, 'a sale of 8,50 € paid by card is recorded for « Village fair »', async () => {
      await volunteer.hasRecordedASale({ totalCents: 850, paymentMethod: 'CARD' });
    });
  });
});
