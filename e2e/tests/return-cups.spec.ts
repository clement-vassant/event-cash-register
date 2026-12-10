import type { Page } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { testWithASecondVolunteerPhone as test } from '../support/browser/secondVolunteerPhone';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * Return cups. Rules and examples: docs/use-cases/return-cups.md.
 * The time a cup return is recorded at and the one it keeps when refunded again, a cup return below 1 cup, returned
 * cups sent anyway to a stand that lends no cups, another number of cups under a cup return id already recorded, and an
 * event in preparation or unknown are proven by the use case and integration tests; a phone reloaded before the answer,
 * « Enregistrement… » during the call, a refund refused and the focus by the screen tests. The cash register reads no
 * cup return back: on the phone, that a cup return is recorded is read from what the API answered it; the report of the
 * organizer counts them (close-the-stand.spec.ts). Here, the journeys of a volunteer who refunds the cups a customer
 * brings back, through the real stack.
 */
test.describe('ReturnCups', () => {
  const accessCode = '4821';
  const lemonade = 'Lemonade 25 cl';
  const crepe = 'Crêpe';

  /**
   * The organizer opened the stand earlier, from their own laptop: the phone holds no organizer session. Without a cup
   * deposit, the stand lends no cups. Returns the name of the event and the link of its cash register.
   */
  async function anOpenStand(
    organizer: Organizer,
    stand: { name: string; cupDepositCents: number | 'no cups' } = { name: 'Village fair', cupDepositCents: 100 },
  ): Promise<{ eventName: string; link: string }> {
    const { cupDepositCents } = stand;
    const eventName = uniqueName(stand.name);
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

  /** In the cash register of a stand that lends cups at 1,00 €, the returned cups at `cups`. */
  async function hasCountedReturnedCups(page: Page, volunteer: Volunteer, cups: number): Promise<void> {
    const stand = await anOpenStand(new Organizer(page));
    await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
    await volunteer.setsTheReturnedCupsTo(cups);
  }

  test('volunteer is asked before the returned cups are refunded, and keeps counting them @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`the stand of « Village fair » is open with « ${lemonade} » at 2,00 € and a cup deposit of 1,00 €, and the returned cups of a volunteer are at 2`, async () => {
      await hasCountedReturnedCups(page, volunteer, 2);
    });

    await when('the volunteer starts refunding the returned cups', async () => {
      await volunteer.startsRefundingTheReturnedCups();
    });

    await then(page, 'they read « Rembourser la consigne de 2 gobelets ? », and no cup return is recorded', async () => {
      await volunteer.isAskedWhetherToRefund(2);
      volunteer.hasRecordedNoCupReturn();
    });

    await when('they do not refund after all, with « Annuler »', async () => {
      await volunteer.doesNotRefundAfterAll();
    });

    await then(page, 'the returned cups are still at 2, with « Rembourser la consigne »', async () => {
      await volunteer.isNoLongerAskedWhetherToRefund();
      await volunteer.seesTheReturnedCupsAt(2);
      await volunteer.isOfferedToRefund();
    });

    await and(page, 'no cup return is recorded', async () => {
      volunteer.hasRecordedNoCupReturn();
    });
  });

  test('volunteer refunds two returned cups, and reads what to give back until the next customer @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given('a volunteer in the cash register of an open stand with a cup deposit of 1,00 €, no sale recorded yet, and the returned cups at 2', async () => {
      await hasCountedReturnedCups(page, volunteer, 2);
    });

    await when('the volunteer refunds the returned cups, with « Rembourser la consigne » then « Rembourser »', async () => {
      await volunteer.refundsTheReturnedCups();
    });

    await then(page, 'they read « 2 gobelets rendus. Rendez 2,00 € au client. »', async () => {
      await volunteer.readsWhatToGiveBackForTheCups(2, '2,00 €');
    });

    await and(page, 'a cup return of 2 cups, for 2,00 €, is recorded, though no sale holds a cup', async () => {
      await volunteer.hasRecordedACupReturn({ cups: 2, refundCents: 200 });
    });

    await and(page, 'the returned cups are at 0, with no « Rembourser la consigne »', async () => {
      await volunteer.seesTheReturnedCupsAt(0);
      await volunteer.isNotOfferedToRefund();
    });

    await when(`they add « ${crepe} » to the order of the next customer`, async () => {
      await volunteer.addsToTheOrder(crepe);
    });

    await then(page, 'they no longer read « 2 gobelets rendus. Rendez 2,00 € au client. », and read « Total : 2,50 € »', async () => {
      await volunteer.readsTheTotal('2,50 €');
      await volunteer.noLongerReadsWhatToGiveBackForTheCups();
    });
  });

  test('the reminder goes away when the returned cups change, and nothing is refunded until a cup is counted @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given('a volunteer who just refunded 2 returned cups and reads « 2 gobelets rendus. Rendez 2,00 € au client. »', async () => {
      await hasCountedReturnedCups(page, volunteer, 2);
      await volunteer.refundsTheReturnedCups();
      await volunteer.readsWhatToGiveBackForTheCups(2, '2,00 €');
      await volunteer.hasRecordedACupReturn({ cups: 2, refundCents: 200 });
    });

    await when('the volunteer sets the returned cups to 1', async () => {
      await volunteer.setsTheReturnedCupsTo(1);
    });

    await then(page, 'they no longer read « 2 gobelets rendus. Rendez 2,00 € au client. », and read « Rembourser la consigne »', async () => {
      await volunteer.noLongerReadsWhatToGiveBackForTheCups();
      await volunteer.isOfferedToRefund();
    });

    await when('they set the returned cups back to 0', async () => {
      await volunteer.setsTheReturnedCupsTo(0);
    });

    await then(page, 'they do not read « Rembourser la consigne », and no other cup return is recorded', async () => {
      await volunteer.isNotOfferedToRefund();
      await volunteer.hasRecordedACupReturn({ cups: 2, refundCents: 200 });
    });
  });

  test('volunteer refunds a returned cup in the middle of an order, which keeps its items, its cups and its total @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand with a cup deposit of 1,00 €, whose order holds 2 « ${lemonade} » and 2 cups`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.setsTheCupsOfTheOrderTo(2);
      await volunteer.readsTheTotal('6,00 €');
    });

    await when('the customer brings a cup back, and the volunteer refunds 1 returned cup', async () => {
      await volunteer.setsTheReturnedCupsTo(1);
      await volunteer.refundsTheReturnedCups();
    });

    await then(page, 'they read « 1 gobelet rendu. Rendez 1,00 € au client. », and a cup return of 1 cup, for 1,00 €, is recorded', async () => {
      await volunteer.readsWhatToGiveBackForTheCups(1, '1,00 €');
      await volunteer.hasRecordedACupReturn({ cups: 1, refundCents: 100 });
    });

    await and(page, `the order still holds 2 « ${lemonade} » and 2 cups, and they read « Total : 6,00 € »`, async () => {
      await volunteer.readsTheTotal('6,00 €');
      await volunteer.seesTheOrderHoldsOnly([{ name: lemonade, quantity: 2 }]);
      await volunteer.seesTheOrderHasCups(2);
      volunteer.hasRecordedNoSale();
    });

    await when('they have the order paid in cash, as it is', async () => {
      await volunteer.hasTheOrderPaidInCash();
    });

    await then(page, 'they read « Vente enregistrée », and a sale of 6,00 € paid in cash is recorded', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.hasRecordedASale({ totalCents: 600, paymentMethod: 'CASH' });
    });

    await and(page, 'they still read « 1 gobelet rendu. Rendez 1,00 € au client. »', async () => {
      await volunteer.readsWhatToGiveBackForTheCups(1, '1,00 €');
    });
  });

  test('volunteer refunds in cash the cups whose deposit was paid by card, and the sale stays paid by card @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`a volunteer in the cash register of an open stand who just had an order of 2 « ${lemonade} » and 2 cups paid by card`, async () => {
      const stand = await anOpenStand(new Organizer(page));
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.setsTheCupsOfTheOrderTo(2);
      await volunteer.readsTheTotal('6,00 €');
      await volunteer.choosesTheCardForTheOrder();
      await volunteer.confirmsThePaymentWasAccepted();
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.hasRecordedASale({ totalCents: 600, paymentMethod: 'CARD' });
    });

    await when('the customer brings the 2 cups back, and the volunteer refunds 2 returned cups', async () => {
      await volunteer.setsTheReturnedCupsTo(2);
      await volunteer.refundsTheReturnedCups();
    });

    await then(page, 'they read « 2 gobelets rendus. Rendez 2,00 € au client. », and a cup return of 2 cups, for 2,00 €, is recorded', async () => {
      await volunteer.readsWhatToGiveBackForTheCups(2, '2,00 €');
      await volunteer.hasRecordedACupReturn({ cups: 2, refundCents: 200 });
    });

    await and(page, 'the sale of 6,00 € is still recorded as paid by card: « Vente enregistrée » and « Annuler la vente »', async () => {
      await volunteer.readsThatTheSaleIsRecorded();
      await volunteer.isOfferedToCancelTheSale();
      volunteer.hasCancelledNoSale();
    });
  });

  test('the answer of a refund is lost, and refunding again records one cup return @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given('a volunteer in the cash register of an open stand with the returned cups at 2, on a phone that will lose the answer of its next refund', async () => {
      await hasCountedReturnedCups(page, volunteer, 2);
      await volunteer.losesTheAnswerOfTheNextCupReturn();
    });

    await when('the volunteer refunds the returned cups, and the cup return is recorded but the answer never reaches the phone', async () => {
      await volunteer.refundsTheReturnedCups();
    });

    await then(page, 'they read « Impossible de joindre le serveur. Le retour n\'est peut-être pas enregistré : réessayez. »', async () => {
      await volunteer.isToldTheCupReturnMayNotBeRecorded();
    });

    await and(page, 'they are still asked « Rembourser la consigne de 2 gobelets ? »', async () => {
      await volunteer.isAskedWhetherToRefund(2);
    });

    await when('they refund the returned cups again, with « Rembourser »', async () => {
      await volunteer.confirmsTheRefund();
    });

    await then(page, 'they read « 2 gobelets rendus. Rendez 2,00 € au client. », and the returned cups are at 0', async () => {
      await volunteer.readsWhatToGiveBackForTheCups(2, '2,00 €');
      await volunteer.seesTheReturnedCupsAt(0);
    });

    await and(page, 'both refunds were that same cup return of 2 cups, for 2,00 €, recorded once', async () => {
      await volunteer.hasRecordedOneCupReturnAcrossTheRetry({ cups: 2, refundCents: 200 });
    });
  });

  test('the returned cups survive a reload of the page @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given('a volunteer in the cash register of an open stand with a cup deposit of 1,00 €, and the returned cups at 2', async () => {
      await hasCountedReturnedCups(page, volunteer, 2);
    });

    await when('the volunteer comes back to the cash register by reloading the page', async () => {
      await volunteer.comesBackToTheCashRegister();
    });

    await then(page, 'they read « Gobelets rendus » at « 1,00 € par gobelet », still at 2', async () => {
      await volunteer.isOfferedToReturnCups('1,00 €');
      await volunteer.seesTheReturnedCupsAt(2);
      await volunteer.isOfferedToRefund();
    });

    await when('they refund the returned cups', async () => {
      await volunteer.refundsTheReturnedCups();
    });

    await then(page, 'they read « 2 gobelets rendus. Rendez 2,00 € au client. », and a cup return of 2 cups, for 2,00 €, is recorded', async () => {
      await volunteer.readsWhatToGiveBackForTheCups(2, '2,00 €');
      await volunteer.hasRecordedACupReturn({ cups: 2, refundCents: 200 });
    });
  });

  test('volunteer at a stand that lends no cups is not offered to return cups @volunteer', async ({ page }) => {
    const volunteer = new Volunteer(page);

    await given(`the stand of « Petanque tournament » is open with « ${crepe} » at 2,50 € and lends no cups, and a volunteer is in its cash register`, async () => {
      const stand = await anOpenStand(new Organizer(page), { name: 'Petanque tournament', cupDepositCents: 'no cups' });
      await volunteer.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
    });

    await when('the volunteer comes back to the cash register', async () => {
      await volunteer.comesBackToTheCashRegister();
      await volunteer.readsTheTotal('0,00 €');
    });

    await then(page, 'they read neither « Gobelets rendus » nor « Rembourser la consigne »', async () => {
      await volunteer.isNotOfferedToReturnCups();
    });
  });

  test('two volunteers refund returned cups at the same time, each on their own phone @volunteer', async ({ page, secondPhonePage }) => {
    const lea = new Volunteer(page);
    const tom = new Volunteer(secondPhonePage);

    await given("Léa and Tom are both in the cash register of an open stand, Léa's returned cups at 2 and Tom's at 1, both asked whether to refund", async () => {
      const stand = await anOpenStand(new Organizer(page));
      await lea.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await tom.hasEnteredTheCashRegister(stand.link, accessCode, stand.eventName);
      await lea.setsTheReturnedCupsTo(2);
      await tom.setsTheReturnedCupsTo(1);
      await lea.startsRefundingTheReturnedCups();
      await tom.startsRefundingTheReturnedCups();
      await lea.isAskedWhetherToRefund(2);
      await tom.isAskedWhetherToRefund(1);
    });

    await when('both refund their returned cups at the same time', async () => {
      await Promise.all([lea.confirmsTheRefund(), tom.confirmsTheRefund()]);
    });

    await then(page, 'Léa reads « 2 gobelets rendus. Rendez 2,00 € au client. », and a cup return of 2 cups is recorded', async () => {
      await lea.readsWhatToGiveBackForTheCups(2, '2,00 €');
      await lea.hasRecordedACupReturn({ cups: 2, refundCents: 200 });
    });

    await and(secondPhonePage, 'Tom reads « 1 gobelet rendu. Rendez 1,00 € au client. », and a cup return of 1 cup is recorded', async () => {
      await tom.readsWhatToGiveBackForTheCups(1, '1,00 €');
      await tom.hasRecordedACupReturn({ cups: 1, refundCents: 100 });
    });
  });
});
