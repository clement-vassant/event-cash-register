import type { EventToPrepare } from '../support/api/organizerApi';
import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { testWithTheOrganizerLaptop as test } from '../support/browser/organizerLaptop';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * Close the stand, and show the report of the event. Rules and examples: docs/use-cases/close-the-stand.md.
 * Closing twice, closing an event in preparation, a payment or a cancellation sent after the closing, the report of an
 * event in preparation, the sales of another event and every sum of the report are proven by CloseTheStandTest,
 * ShowTheEventReportTest and the integration tests (more cups returned than the sales hold included); « Clôture… »,
 * the server that cannot be reached, « Actualiser » and a report with no sale by the screen tests. Here, the journeys
 * of the organizer who reads the report, cups returned included, closes the stand and reads the final report, and of
 * the volunteers who find the cash register closed, while selling or refunding cups, through the real stack.
 */
test.describe('CloseTheStand', () => {
  const accessCode = '4821';
  const lemonade = 'Lemonade 25 cl';
  const crepe = 'Crêpe';

  /**
   * « Lemonade 25 cl » at 2,00 €, « Crêpe » at 2,50 €, a cup deposit of 1,00 € and a cash float of 150,00 € unless
   * told otherwise, opened through the API. Returns the name and the id of the event.
   */
  async function anOpenStandPreparedBy(
    organizer: Organizer,
    prepare: (event: EventToPrepare) => Promise<string>,
    cashFloatCents = 15000,
  ): Promise<{ eventName: string; eventId: string }> {
    const eventName = uniqueName('Village fair');
    const eventId = await prepare({
      name: eventName,
      date: '2027-06-14',
      cashFloatCents,
      volunteerAccessCode: accessCode,
    });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: lemonade, category: 'DRINK', priceCents: 200 });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: crepe, category: 'FOOD', priceCents: 250 });
    await organizer.hasSetTheCupDeposit(eventId, 100);
    await organizer.hasOpenedTheStand(eventId);
    return { eventName, eventId };
  }

  /** The organizer is logged in on their laptop. */
  function anOpenStandOfTheLoggedInOrganizer(
    organizer: Organizer,
    cashFloatCents?: number,
  ): Promise<{ eventName: string; eventId: string }> {
    return anOpenStandPreparedBy(organizer, (event) => organizer.hasPreparedAnEvent(event), cashFloatCents);
  }

  /** The organizer opened it from their own laptop: the phone holds no organizer session. */
  function anOpenStandOfAnotherDevice(organizer: Organizer): Promise<{ eventName: string; eventId: string }> {
    return anOpenStandPreparedBy(organizer, (event) => organizer.hasPreparedAnEventInAnEarlierSession(event));
  }

  test('organizer reads the provisional report of an open stand, cancelled sale told apart', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);
    let eventName = '';

    await given(`the stand of « Village fair » is open with a cash float of 150,00 €, and has a sale of 2 « ${lemonade} », 1 « ${crepe} » and 2 cups paid in cash, a sale of 1 « ${crepe} » paid by card, and a cancelled sale of 1 « ${lemonade} » and 1 cup`, async () => {
      await organizer.isLoggedIn();
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      eventName = stand.eventName;
      await volunteers.hasRecordedTheseSalesEarlier(stand.eventId, accessCode, [
        { items: { [lemonade]: 2, [crepe]: 1 }, cups: 2, paymentMethod: 'CASH' },
        { items: { [crepe]: 1 }, cups: 0, paymentMethod: 'CARD' },
        { items: { [lemonade]: 1 }, cups: 1, paymentMethod: 'CASH', cancelled: true },
      ]);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.seesTheEventStatus('Ouverte');
    });

    await when('the organizer opens « Bilan provisoire » from the page of the event', async () => {
      await organizer.opensTheReport('Bilan provisoire');
    });

    await then(page, 'they read « Bilan provisoire » for « Village fair », with « Actualiser »', async () => {
      await organizer.seesTheProvisionalReportOf(eventName);
    });

    await and(page, 'they read « Total encaissé : 11,00 € » for 2 sales, « Espèces : 8,50 € » and « Carte : 2,50 € », and « Espèces attendues dans la caisse : 158,50 € »', async () => {
      await organizer.readsWhatWasPaid({ total: '11,00 €', sales: '2 ventes', inCash: '8,50 €', byCard: '2,50 €' });
      await organizer.readsTheExpectedCash('158,50 €', '150,00 €');
    });

    await and(page, `the detail lists « ${lemonade} » sold 2 times for 4,00 € and « ${crepe} » 2 times for 5,00 €, 2 cups lent for 2,00 €, and « 1 vente annulée : 3,00 € » apart`, async () => {
      await organizer.readsTheDetailByItem(
        [
          { name: lemonade, quantitySold: 2, amount: '4,00 €' },
          { name: crepe, quantitySold: 2, amount: '5,00 €' },
        ],
        '9,00 €',
      );
      await organizer.readsTheCups({ lent: 2, depositsPaid: '2,00 €' });
      await organizer.readsTheCancelledSalesApart('1 vente annulée : 3,00 €', 'Elle ne compte dans aucun total.');
    });
  });

  test('organizer reads the cups returned in the report, their deposits taken out of the expected cash even when paid by card', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);

    await given(`the stand of « Village fair » is open with a cash float of 50,00 €, and has a sale of 3 « ${lemonade} » and 3 cups paid by card, and a cup return of 2 cups`, async () => {
      await organizer.isLoggedIn();
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer, 5000);
      await volunteers.hasRecordedTheseSalesEarlier(stand.eventId, accessCode, [
        { items: { [lemonade]: 3 }, cups: 3, paymentMethod: 'CARD' },
      ]);
      await volunteers.hasRefundedReturnedCupsEarlier(stand.eventId, accessCode, 2);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.isOfferedTheReport('Bilan provisoire');
    });

    await when('the organizer opens « Bilan provisoire » from the page of the event', async () => {
      await organizer.opensTheReport('Bilan provisoire');
    });

    await then(page, 'they read « Espèces attendues dans la caisse : 48,00 € »: the 2,00 € of cup deposits refunded come out of the cash float, though paid by card', async () => {
      await organizer.readsWhatWasPaid({ total: '9,00 €', sales: '1 vente', inCash: '0,00 €', byCard: '9,00 €' });
      await organizer.readsTheExpectedCash('48,00 €', '50,00 €');
    });

    await and(page, 'under « Gobelets », they read « Gobelets rendus : 2 », « Consignes rendues : 2,00 € » and « Gobelets non rendus : 1 », of the 3 cups lent', async () => {
      await organizer.readsTheCupsLentAndReturned({
        lent: 3,
        depositsPaid: '3,00 €',
        returned: 2,
        depositsRefunded: '2,00 €',
        notReturned: 1,
      });
    });
  });

  test('organizer is asked before the stand closes, and keeps it open', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('the organizer is on the page of « Village fair », whose stand is open', async () => {
      await organizer.isLoggedIn();
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.canCloseTheStand();
    });

    await when('they click « Clôturer la buvette »', async () => {
      await organizer.asksToCloseTheStand();
    });

    await then(page, 'they are asked « Clôturer la buvette ? », and warned that closing is final', async () => {
      await organizer.isWarnedBeforeClosingTheStand(
        "Plus aucune vente ne pourra être enregistrée et les bénévoles n'auront plus accès à la caisse. La clôture est définitive.",
      );
    });

    await when('they choose « Garder la buvette ouverte »', async () => {
      await organizer.keepsTheStandOpen();
    });

    await then(page, 'the stand is still open, and still offers « Clôturer la buvette »', async () => {
      await organizer.seesTheEventStatus('Ouverte');
      await organizer.canCloseTheStand();
    });
  });

  test('organizer closes the stand, then reads the final report', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);
    let eventName = '';

    await given(`the organizer is on the page of « Village fair », whose stand is open and has a sale of 2 « ${lemonade} » paid in cash`, async () => {
      await organizer.isLoggedIn();
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      eventName = stand.eventName;
      await volunteers.hasRecordedTheseSalesEarlier(stand.eventId, accessCode, [
        { items: { [lemonade]: 2 }, cups: 0, paymentMethod: 'CASH' },
      ]);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.isOfferedTheReport('Bilan provisoire');
    });

    await when('they close the stand with « Clôturer la buvette », and confirm', async () => {
      await organizer.asksToCloseTheStand();
      await organizer.confirmsClosingTheStand();
    });

    await then(page, 'they read « La buvette est clôturée. », the event is « Clôturée », with the time it was closed at', async () => {
      await organizer.seesTheEventStatus('Clôturée');
      await organizer.seesWhenTheStandWasClosed();
    });

    await and(page, 'the page offers neither « Clôturer la buvette » nor to share the cash register, and offers « Bilan »', async () => {
      await organizer.cannotCloseTheStand();
      await organizer.seesNoWayToShareTheCashRegister();
      await organizer.isOfferedTheReport('Bilan');
    });

    await when('they open « Bilan »', async () => {
      await organizer.opensTheReport('Bilan');
    });

    await then(page, 'they read « Bilan », no longer « Bilan provisoire », « Total encaissé : 4,00 € » for 1 sale, all in cash', async () => {
      await organizer.seesTheFinalReportOf(eventName);
      await organizer.seesWhenTheStandWasClosed();
      await organizer.readsWhatWasPaid({ total: '4,00 €', sales: '1 vente', inCash: '4,00 €', byCard: '0,00 €' });
    });
  });

  test('volunteer still in the cash register reads that it is closed at their next tap @volunteer', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteer = new Volunteer(page);
    let eventId = '';

    await given(`a volunteer is in the cash register of « Village fair », whose order holds 2 « ${lemonade} »`, async () => {
      const stand = await anOpenStandOfAnotherDevice(organizer);
      eventId = stand.eventId;
      await volunteer.hasEnteredTheCashRegister(await organizer.sharesTheCashRegisterLink(eventId), accessCode, stand.eventName);
      await volunteer.addsToTheOrder(lemonade, 2);
      await volunteer.readsTheTotal('4,00 €');
    });

    await given('the organizer closed the stand since, from their laptop', async () => {
      await organizer.hasClosedTheStand(eventId);
    });

    await when(`the volunteer adds « ${crepe} » to the order`, async () => {
      await volunteer.addsToTheOrder(crepe);
    });

    await then(page, `they read « La caisse est fermée. », and neither their order nor « ${lemonade} » or « ${crepe} »`, async () => {
      await volunteer.readsThatTheCashRegisterIsClosed();
      await volunteer.readsNoneOf([lemonade, crepe]);
    });
  });

  test('volunteer counting returned cups reads that the cash register is closed when refunding, and no cup return is recorded @volunteer', async ({ page, organizerPage }) => {
    const organizer = new Organizer(organizerPage);
    const volunteer = new Volunteer(page);
    let eventId = '';

    await given(`a volunteer is in the cash register of « Village fair », which lent 1 cup with a sale of 1 « ${lemonade} », and their returned cups are at 2`, async () => {
      await organizer.isLoggedIn();
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      eventId = stand.eventId;
      await volunteer.hasRecordedTheseSalesEarlier(eventId, accessCode, [
        { items: { [lemonade]: 1 }, cups: 1, paymentMethod: 'CASH' },
      ]);
      await volunteer.hasEnteredTheCashRegister(await organizer.sharesTheCashRegisterLink(eventId), accessCode, stand.eventName);
      await volunteer.setsTheReturnedCupsTo(2);
      await volunteer.isOfferedToRefund();
    });

    await given('the organizer closed the stand since, from their laptop', async () => {
      await organizer.hasClosedTheStand(eventId);
    });

    await when('the volunteer refunds the returned cups, with « Rembourser la consigne » then « Rembourser »', async () => {
      await volunteer.refundsTheReturnedCups();
    });

    await then(page, 'they read « La caisse est fermée. », and neither « Gobelets rendus » nor the menu', async () => {
      await volunteer.readsThatTheCashRegisterIsClosed();
      await volunteer.readsNoneOf(['Gobelets rendus', 'Rembourser la consigne', lemonade, crepe]);
    });

    await and(page, 'the cup return of 2 cups was refused as the stand is closed', async () => {
      await volunteer.hasHadTheCupReturnRefusedAsTheStandIsClosed(2);
    });

    await and(organizerPage, 'no cup return is recorded: in « Bilan », the organizer reads « Gobelets rendus : 0 » and « Gobelets non rendus : 1 »', async () => {
      await organizer.opensTheEventPage(eventId);
      await organizer.opensTheReport('Bilan');
      await organizer.readsTheCupsLentAndReturned({
        lent: 1,
        depositsPaid: '1,00 €',
        returned: 0,
        depositsRefunded: '0,00 €',
        notReturned: 1,
      });
    });
  });

  test('volunteer can no longer enter the cash register of a closed stand with the right code @volunteer', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteer = new Volunteer(page);

    await given('the volunteer access code of « Village fair » is 4821, and the organizer closed its stand', async () => {
      const stand = await anOpenStandOfAnotherDevice(organizer);
      await organizer.hasClosedTheStand(stand.eventId);
      await volunteer.followsTheCashRegisterLinkOf(stand.eventId);
      await volunteer.isAskedForTheAccessCode();
    });

    await when('a volunteer enters its cash register with 4821', async () => {
      await volunteer.entersTheCashRegisterWith(accessCode);
    });

    await then(page, `they read « La caisse est fermée. », and neither « ${lemonade} » nor « ${crepe} »`, async () => {
      await volunteer.readsThatTheCashRegisterIsClosed();
      await volunteer.readsNoneOf([lemonade, crepe]);
    });
  });

  test('organizer finds the closed event « Clôturée » in « Mes événements »', async ({ page }) => {
    const organizer = new Organizer(page);
    let eventName = '';

    await given('the organizer is logged in, and closed the stand of « Village fair »', async () => {
      await organizer.isLoggedIn();
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      eventName = stand.eventName;
      await organizer.hasClosedTheStand(stand.eventId);
    });

    await when('they open « Mes événements »', async () => {
      await organizer.opensMyEvents();
    });

    await then(page, '« Village fair » is listed « Clôturée »', async () => {
      await organizer.seesInMyEvents({ name: eventName, date: 'lundi 14 juin 2027', status: 'Clôturée' });
    });
  });
});
