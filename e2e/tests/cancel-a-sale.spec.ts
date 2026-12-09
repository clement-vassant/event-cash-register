import { expect } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';

/**
 * Cancel a sale. Rules and examples: docs/use-cases/cancel-a-sale.md.
 * The time a sale is cancelled at and the one it keeps when cancelled twice, what a cancelled sale still holds, a sale
 * never recorded or of another event, and a payment under the id of a cancelled sale are proven by the use case and
 * integration tests; a server that cannot be reached at all, « Annulation… » during the call and an order found already
 * paid by the screen tests. Nothing in the API reads sales back yet: that a sale is cancelled is read from what the API
 * answered the phone. Here, the journeys of a volunteer who cancels the sale they just recorded, through the real stack.
 */
test.describe('CancelASale', () => {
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

  /** 2 « Lemonade 25 cl » and 2 cups at 1,00 €, paid in cash: a sale of 6,00 €. Returns the id of the sale. */
  async function hasJustHadTwoLemonadesAndTwoCupsPaidInCash(volunteer: Volunteer): Promise<string> {
    await volunteer.addsToTheOrder(lemonade, 2);
    await volunteer.setsTheCupsOfTheOrderTo(2);
    await volunteer.readsTheTotal('6,00 €');
    await volunteer.hasTheOrderPaidInCash();
    await volunteer.readsThatTheSaleIsRecorded();
    const sale = await volunteer.hasRecordedASale({ totalCents: 600, paymentMethod: 'CASH' });
    return sale.id;
  }

  test('volunteer is asked before a sale is cancelled, and keeps it @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`the stand of « Village fair » is open with « ${lemonade} » at 2,00 €, « ${crepe} » at 2,50 € and a cup deposit of 1,00 €, and the order of a volunteer holds 2 « ${lemonade} » and 2 cups`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.setsTheCupsOfTheOrderTo(2);
      await volunteer.readsTheTotal('6,00 €');
    });

    await when('the volunteer has the order paid in cash', async () => {
      await volunteer.hasTheOrderPaidInCash();
    });

    await then(page, 'they read « Annuler la vente » next to « Vente enregistrée »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.isOfferedToCancelTheSale();
      await volunteer.hasRecordedASale({ totalCents: 600, paymentMethod: 'CASH' });
    });

    await when('they start cancelling the sale', async () => {
      await volunteer.startsCancellingTheSale();
    });

    await then(page, 'they read « Annuler la vente de 6,00 € en espèces ? », and the sale is not cancelled', async () => {
      await volunteer.isAskedWhetherToCancelTheSale('6,00 €', 'CASH');
      volunteer.hasCancelledNoSale();
    });

    await when('they keep the sale with « Garder la vente »', async () => {
      await volunteer.keepsTheSale();
    });

    await then(page, 'they still read « Vente enregistrée », and the sale of 6,00 € is not cancelled', async () => {
      await volunteer.isNoLongerAskedWhetherToCancelTheSale();
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.isOfferedToCancelTheSale();
      volunteer.hasCancelledNoSale();
    });
  });

  // Two journeys rather than one: each step is held on screen in the CI, and the whole chain would not fit the time of a test.
  test('volunteer cancels a sale paid in cash by mistake, and has the order that comes back paid by card @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);
    let cashSaleId = '';

    await given(`a volunteer in the cash register of an open stand who just had an order of 2 « ${lemonade} » and 2 cups paid in cash by mistake`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      cashSaleId = await hasJustHadTwoLemonadesAndTwoCupsPaidInCash(volunteer);
    });

    await when('the volunteer cancels the sale and confirms', async () => {
      await volunteer.cancelsTheSale();
    });

    await then(page, 'they read « Vente annulée. Si le client a payé, rendez-lui 6,00 €. »', async () => {
      await volunteer.readsWhatToGiveBack('6,00 €', 'CASH');
      await volunteer.noLongerReadsThatTheSaleIsRecorded();
    });

    await and(page, 'the sale of 6,00 € paid in cash is cancelled, and is no longer offered to cancel', async () => {
      await volunteer.hasCancelledTheSale(cashSaleId);
      await volunteer.isNotOfferedToCancelTheSale();
    });

    await and(page, `the order holds 2 « ${lemonade} » and 2 cups again, for « Total : 6,00 € »`, async () => {
      await volunteer.readsTheTotal('6,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.seesTheOrderHasCups(2);
    });

    await when('they have the order that came back paid by card', async () => {
      await volunteer.choosesTheCardForTheOrder();
      await volunteer.readsTheAmountToTypeOnThePaymentTerminal('6,00 €');
      await volunteer.confirmsThePaymentWasAccepted();
    });

    await then(page, 'they read « Vente enregistrée » and « Commande vide »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.seesAnEmptyOrder();
      await volunteer.noLongerReadsWhatToGiveBack();
    });

    await and(page, 'a new sale of 6,00 € paid by card is recorded, the sale paid in cash stays cancelled', async () => {
      const cardSale = await volunteer.hasRecordedASale({ totalCents: 600, paymentMethod: 'CARD' });
      expect(cardSale.id).not.toBe(cashSaleId);
      await volunteer.hasCancelledTheSale(cashSaleId);
    });
  });

  test('volunteer cancels a sale paid by card, and the reminder goes away with the next change of the order @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);
    let cardSaleId = '';

    await given(`a volunteer in the cash register of an open stand who just had an order of 1 « ${crepe} » paid by card`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(crepe);
      await volunteer.readsTheTotal('2,50 €');
      await volunteer.choosesTheCardForTheOrder();
      await volunteer.readsTheAmountToTypeOnThePaymentTerminal('2,50 €');
      await volunteer.confirmsThePaymentWasAccepted();
      await volunteer.readsThatTheSaleIsRecorded();
      cardSaleId = (await volunteer.hasRecordedASale({ totalCents: 250, paymentMethod: 'CARD' })).id;
    });

    await when('the volunteer starts cancelling the sale', async () => {
      await volunteer.startsCancellingTheSale();
    });

    await then(page, 'they read « Annuler la vente de 2,50 € par carte ? »', async () => {
      await volunteer.isAskedWhetherToCancelTheSale('2,50 €', 'CARD');
    });

    await when('they confirm', async () => {
      await volunteer.confirmsTheCancellation();
    });

    await then(page, 'they read « Vente annulée. Si le client a payé, remboursez 2,50 € sur le terminal de paiement. »', async () => {
      await volunteer.readsWhatToGiveBack('2,50 €', 'CARD');
      await volunteer.hasCancelledTheSale(cardSaleId);
    });

    await and(page, `the order holds 1 « ${crepe} » again, for « Total : 2,50 € »`, async () => {
      await volunteer.readsTheTotal('2,50 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: crepe, quantity: 1 }]);
      await volunteer.seesTheOrderHasCups(0);
    });

    await when(`they add « ${crepe} » to the order`, async () => {
      await volunteer.addsToTheOrder(crepe);
    });

    await then(page, 'they no longer read « Vente annulée. … », and read « Total : 5,00 € »', async () => {
      await volunteer.readsTheTotal('5,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: crepe, quantity: 2 }]);
      await volunteer.noLongerReadsWhatToGiveBack();
    });
  });

  test('the answer of a cancellation is lost, and cancelling again cancels the sale only once @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);
    let saleId = '';

    await given(`a volunteer in the cash register of an open stand who just had an order of 2 « ${lemonade} » and 2 cups paid in cash, on a phone that will lose the answer of its next cancellation`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      saleId = await hasJustHadTwoLemonadesAndTwoCupsPaidInCash(volunteer);
      await volunteer.losesTheAnswerOfTheNextCancellation();
    });

    await when('the volunteer cancels the sale and confirms, and the sale is cancelled but the answer never reaches the phone', async () => {
      await volunteer.cancelsTheSale();
    });

    await then(page, 'they read « Impossible de joindre le serveur. La vente n\'est peut-être pas annulée : réessayez. »', async () => {
      await volunteer.isToldTheSaleMayNotBeCancelled();
    });

    await and(page, 'they are still asked « Annuler la vente de 6,00 € en espèces ? »', async () => {
      await volunteer.isAskedWhetherToCancelTheSale('6,00 €', 'CASH');
    });

    await when('they cancel the sale again with « Annuler la vente »', async () => {
      await volunteer.confirmsTheCancellation();
    });

    await then(page, 'they read « Vente annulée. Si le client a payé, rendez-lui 6,00 €. »', async () => {
      await volunteer.readsWhatToGiveBack('6,00 €', 'CASH');
    });

    await and(page, `the order holds 2 « ${lemonade} » and 2 cups again, for « Total : 6,00 € »`, async () => {
      await volunteer.readsTheTotal('6,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.seesTheOrderHasCups(2);
    });

    await and(page, 'both cancellations were that same sale, accepted both times', async () => {
      await volunteer.hasCancelledTheSaleOnceAcrossTheRetry(saleId);
    });
  });

  test('volunteer is no longer offered to cancel a sale once the next order has started or the page was reloaded @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand who just had an order of 2 « ${lemonade} » and 2 cups paid in cash, and reads « Annuler la vente »`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await hasJustHadTwoLemonadesAndTwoCupsPaidInCash(volunteer);
      await volunteer.isOfferedToCancelTheSale();
    });

    await when(`the volunteer adds « ${crepe} » to a new order`, async () => {
      await volunteer.addsToTheOrder(crepe);
    });

    await then(page, 'they no longer read « Annuler la vente »', async () => {
      await volunteer.readsTheTotal('2,50 €');
      await volunteer.noLongerReadsThatTheSaleIsRecorded();
      await volunteer.isNotOfferedToCancelTheSale();
    });

    await when('they have that order paid in cash', async () => {
      await volunteer.hasTheOrderPaidInCash();
    });

    await then(page, 'they read « Annuler la vente » next to « Vente enregistrée »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.isOfferedToCancelTheSale();
    });

    await when('they come back to the cash register by reloading the page', async () => {
      await volunteer.comesBackToTheCashRegister();
    });

    await then(page, 'they read neither « Vente enregistrée » nor « Annuler la vente »', async () => {
      await volunteer.readsTheTotal('0,00 €');
      await volunteer.seesAnEmptyOrder();
      await volunteer.noLongerReadsThatTheSaleIsRecorded();
      await volunteer.isNotOfferedToCancelTheSale();
    });

    await and(page, 'no sale was cancelled', async () => {
      volunteer.hasCancelledNoSale();
    });
  });

  test('volunteer cancels the sale of a customer who leaves, and clears the order that came back @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand who cancelled the sale of 2 « ${lemonade} » and 2 cups paid in cash`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      const saleId = await hasJustHadTwoLemonadesAndTwoCupsPaidInCash(volunteer);
      await volunteer.cancelsTheSale();
      await volunteer.readsWhatToGiveBack('6,00 €', 'CASH');
      await volunteer.hasCancelledTheSale(saleId);
      await volunteer.readsTheTotal('6,00 €');
    });

    await when('the volunteer clears the order and confirms', async () => {
      await volunteer.clearsTheOrder();
    });

    await then(page, 'they read « Commande vide » and « Total : 0,00 € »', async () => {
      await volunteer.seesAnEmptyOrder();
      await volunteer.readsTheTotal('0,00 €');
      await volunteer.seesTheOrderHasCups(0);
    });

    await and(page, 'they no longer read « Vente annulée. Si le client a payé, rendez-lui 6,00 €. »', async () => {
      await volunteer.noLongerReadsWhatToGiveBack();
      await volunteer.isNotOfferedToCancelTheSale();
    });
  });
});
