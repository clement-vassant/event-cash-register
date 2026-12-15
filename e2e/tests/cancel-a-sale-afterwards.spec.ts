import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';
import type { ListedSale } from '../support/screens/SalesSection';

/**
 * Cancel a sale afterwards. Rules and examples: docs/use-cases/cancel-a-sale-afterwards.md.
 * The time a sale is cancelled at, an event in preparation, a sale of another event and the event of another association
 * are proven by CancelASaleAfterwardsTest and SalesIntegrationTest; a cancelled sale not offered to cancel, keeping the
 * sale, a sale already cancelled, « Annulation… » during the call and a server that cannot be reached by the screen
 * tests. The server stamps each sale when it is paid and when it is cancelled: here, those times are any time. Here, the
 * journeys of the organizer who cancels, from « Ventes » under the report of the real stack, a sale the volunteers
 * recorded, while the stand is open and once it is closed, and reads the report that no longer counts it.
 */
test.describe('CancelASaleAfterwards', () => {
  const accessCode = '4821';
  const lemonade = 'Lemonade 25 cl';
  const crepe = 'Crêpe';
  const saleInCash: ListedSale = { paymentMethod: 'Espèces', total: '4,00 €' };

  /**
   * The organizer is logged in on their laptop, and opened the stand of « Village fair » through the API, with
   * « Lemonade 25 cl » at 2,00 €, « Crêpe » at 2,50 € and a cash float of 150,00 €; the volunteers then recorded a sale of
   * 2 « Lemonade 25 cl » paid in cash and a sale of 1 « Crêpe » paid by card. Returns the name and the id of the event.
   */
  async function anOpenStandWithTwoSales(
    organizer: Organizer,
    volunteers: Volunteer,
  ): Promise<{ eventName: string; eventId: string }> {
    await organizer.isLoggedIn();
    const eventName = uniqueName('Village fair');
    const eventId = await organizer.hasPreparedAnEvent({
      name: eventName,
      date: '2027-06-14',
      cashFloatCents: 15000,
      volunteerAccessCode: accessCode,
    });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: lemonade, category: 'DRINK', priceCents: 200 });
    await organizer.hasAddedAnItemToTheMenu(eventId, { name: crepe, category: 'FOOD', priceCents: 250 });
    await organizer.hasOpenedTheStand(eventId);
    await volunteers.hasRecordedTheseSalesEarlier(eventId, accessCode, [
      { items: { [lemonade]: 2 }, cups: 0, paymentMethod: 'CASH' },
      { items: { [crepe]: 1 }, cups: 0, paymentMethod: 'CARD' },
    ]);
    return { eventName, eventId };
  }

  test('organizer cancels a sale from the list of the sales while the stand is open, and the provisional report no longer counts it', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);
    let eventName = '';

    await given(`the stand of « Village fair » is open with a cash float of 150,00 €, and the volunteers recorded a sale of 2 « ${lemonade} » paid in cash, then a sale of 1 « ${crepe} » paid by card`, async () => {
      const stand = await anOpenStandWithTwoSales(organizer, volunteers);
      eventName = stand.eventName;
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.opensTheReport('Bilan provisoire');
      await organizer.seesTheProvisionalReportOf(eventName);
      await organizer.readsWhatWasPaid({ total: '6,50 €', sales: '2 ventes', inCash: '4,00 €', byCard: '2,50 €' });
    });

    await when('the organizer opens the sale of 4,00 € paid « Espèces » in « Ventes », and starts cancelling it with « Annuler la vente »', async () => {
      await organizer.opensTheSale(saleInCash);
      await organizer.startsCancellingTheSale(saleInCash);
    });

    await then(page, 'they are asked « Annuler la vente de 4,00 € en espèces de … ? »', async () => {
      await organizer.isAskedWhetherToCancelTheSale(saleInCash);
    });

    await when('they confirm with « Annuler la vente »', async () => {
      await organizer.confirmsTheCancellationOfTheSale();
    });

    await then(page, 'they read « Vente annulée : elle ne compte plus dans le bilan. » in the sale, which stays open in its place and reads « Annulée à … », without « Annuler la vente »', async () => {
      await organizer.readsTheSaleIsCancelled(saleInCash);
    });

    await when('they go back up to the report with « Voir le bilan »', async () => {
      await organizer.goesBackUpToTheReport(saleInCash);
    });

    await then(page, '« Bilan provisoire » no longer counts the sale: 2,50 € paid, 150,00 € of cash expected, « 1 vente annulée : 4,00 € » apart', async () => {
      await organizer.isBackAtTheTopOfTheReport('Bilan provisoire');
      await organizer.readsWhatWasPaid({ total: '2,50 €', sales: '1 vente', inCash: '0,00 €', byCard: '2,50 €' });
      await organizer.readsTheExpectedCash('150,00 €', '150,00 €');
      await organizer.readsTheCancelledSalesApart('1 vente annulée : 4,00 €', 'Elle ne compte dans aucun total.');
    });
  });

  test('organizer cancels a sale from the list of the sales once the stand is closed, and the report no longer counts it', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);
    let eventName = '';

    await given(`the stand of « Village fair » had a sale of 2 « ${lemonade} » paid in cash and a sale of 1 « ${crepe} » paid by card, and the organizer closed it`, async () => {
      const stand = await anOpenStandWithTwoSales(organizer, volunteers);
      eventName = stand.eventName;
      await organizer.hasClosedTheStand(stand.eventId);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.opensTheReport('Bilan');
      await organizer.seesTheFinalReportOf(eventName);
      await organizer.readsWhatWasPaid({ total: '6,50 €', sales: '2 ventes', inCash: '4,00 €', byCard: '2,50 €' });
    });

    await when('the organizer opens the sale of 4,00 € paid « Espèces » in « Ventes », cancels it and confirms', async () => {
      await organizer.opensTheSale(saleInCash);
      await organizer.startsCancellingTheSale(saleInCash);
      await organizer.isAskedWhetherToCancelTheSale(saleInCash);
      await organizer.confirmsTheCancellationOfTheSale();
    });

    await then(page, 'they read « Vente annulée : elle ne compte plus dans le bilan. » in the sale, which reads « Annulée à … »', async () => {
      await organizer.readsTheSaleIsCancelled(saleInCash);
    });

    await when('they go back up to the report with « Voir le bilan »', async () => {
      await organizer.goesBackUpToTheReport(saleInCash);
    });

    await then(page, '« Bilan » no longer counts the sale: 2,50 € paid, 150,00 € of cash expected, « 1 vente annulée : 4,00 € » apart', async () => {
      await organizer.isBackAtTheTopOfTheReport('Bilan');
      await organizer.readsWhatWasPaid({ total: '2,50 €', sales: '1 vente', inCash: '0,00 €', byCard: '2,50 €' });
      await organizer.readsTheExpectedCash('150,00 €', '150,00 €');
      await organizer.readsTheCancelledSalesApart('1 vente annulée : 4,00 €', 'Elle ne compte dans aucun total.');
    });

    await and(page, 'the stand is still closed', async () => {
      await organizer.seesTheFinalReportOf(eventName);
      await organizer.seesTheEventStatus('Clôturée');
    });
  });
});
