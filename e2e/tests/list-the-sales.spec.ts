import { Organizer } from '../support/actors/Organizer';
import { Volunteer } from '../support/actors/Volunteer';
import { uniqueName } from '../support/data';
import { given, test, then, when } from '../support/evidence';

/**
 * List the sales. Rules and examples: docs/use-cases/list-the-sales.md.
 * The order of the sales at given times, an event with no sale, an event in preparation that does not offer to list its
 * sales or refuses it, and the event of another association are proven by ListTheSalesTest and SalesIntegrationTest;
 * the sales of another day, « Annulée le … », a sale without cup, the sales that cannot be read and « Réessayer » by the
 * screen tests. The server stamps each sale when it is paid: here, the time of a sale is any time, and its order is
 * the order the volunteers recorded the sales in. Here, the journeys of the organizer who reads, under the report of
 * the real stack, the sales the volunteers recorded, while the stand is open and once it is closed.
 */
test.describe('ListTheSales', () => {
  const accessCode = '4821';
  const lemonade = 'Lemonade 25 cl';
  const crepe = 'Crêpe';

  /**
   * The organizer is logged in on their laptop, and opened the stand of « Village fair » through the API, with
   * « Lemonade 25 cl » at 2,00 €, « Crêpe » at 2,50 € and a cup deposit of 1,00 €. Returns the name and the id of the event.
   */
  async function anOpenStandOfTheLoggedInOrganizer(organizer: Organizer): Promise<{ eventName: string; eventId: string }> {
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
    await organizer.hasSetTheCupDeposit(eventId, 100);
    await organizer.hasOpenedTheStand(eventId);
    return { eventName, eventId };
  }

  test('organizer reads the sales under the provisional report, the most recent first, and opens one on its items and cups', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);
    let eventName = '';

    await given(`the stand of « Village fair » is open, and the volunteers recorded, in this order, a sale of 2 « ${lemonade} », 1 « ${crepe} » and 2 cups paid in cash, a sale of 1 « ${crepe} » paid by card, then a sale of 1 « ${lemonade} » and 1 cup paid in cash and cancelled`, async () => {
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      eventName = stand.eventName;
      await volunteers.hasRecordedTheseSalesEarlier(stand.eventId, accessCode, [
        { items: { [lemonade]: 2, [crepe]: 1 }, cups: 2, paymentMethod: 'CASH' },
        { items: { [crepe]: 1 }, cups: 0, paymentMethod: 'CARD' },
        { items: { [lemonade]: 1 }, cups: 1, paymentMethod: 'CASH', cancelled: true },
      ]);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.isOfferedTheReport('Bilan provisoire');
    });

    await when('the organizer opens « Bilan provisoire » from the page of the event', async () => {
      await organizer.opensTheReport('Bilan provisoire');
    });

    await then(page, 'under the report, « Ventes » lists the 3 sales the most recent first, each folded: the sale of 3,00 € paid « Espèces » read « Annulée à … » without being opened, the sale of 2,50 € paid « Carte », then the sale of 8,50 € paid « Espèces »', async () => {
      await organizer.seesTheProvisionalReportOf(eventName);
      await organizer.readsTheSalesMostRecentFirst([
        { paymentMethod: 'Espèces', total: '3,00 €', cancelled: true },
        { paymentMethod: 'Carte', total: '2,50 €' },
        { paymentMethod: 'Espèces', total: '8,50 €' },
      ]);
    });

    await when('they open the sale of 8,50 € paid « Espèces »', async () => {
      await organizer.opensTheSale({ paymentMethod: 'Espèces', total: '8,50 €' });
    });

    await then(page, `it holds « 2 × ${lemonade} », « 1 × ${crepe} » and « 2 gobelets »`, async () => {
      await organizer.readsWhatTheSaleHolds({ paymentMethod: 'Espèces', total: '8,50 €' }, [
        `2 × ${lemonade}`,
        `1 × ${crepe}`,
        '2 gobelets',
      ]);
    });
  });

  test('organizer still reads the sales under the final report once the stand is closed', async ({ page }) => {
    const organizer = new Organizer(page);
    const volunteers = new Volunteer(page);
    let eventName = '';

    await given(`the stand of « Village fair » had a sale of 2 « ${lemonade} » paid in cash, and the organizer closed it`, async () => {
      const stand = await anOpenStandOfTheLoggedInOrganizer(organizer);
      eventName = stand.eventName;
      await volunteers.hasRecordedTheseSalesEarlier(stand.eventId, accessCode, [
        { items: { [lemonade]: 2 }, cups: 0, paymentMethod: 'CASH' },
      ]);
      await organizer.hasClosedTheStand(stand.eventId);
      await organizer.opensTheEventPage(stand.eventId);
      await organizer.seesTheEventStatus('Clôturée');
    });

    await when('the organizer opens « Bilan » from the page of the event', async () => {
      await organizer.opensTheReport('Bilan');
    });

    await then(page, 'under « Bilan », « Ventes » lists the sale of 4,00 € paid « Espèces »', async () => {
      await organizer.seesTheFinalReportOf(eventName);
      await organizer.readsTheSalesMostRecentFirst([{ paymentMethod: 'Espèces', total: '4,00 €' }]);
    });

    await when('they open it', async () => {
      await organizer.opensTheSale({ paymentMethod: 'Espèces', total: '4,00 €' });
    });

    await then(page, `it holds « 2 × ${lemonade} », and no cup`, async () => {
      await organizer.readsWhatTheSaleHolds({ paymentMethod: 'Espèces', total: '4,00 €' }, [`2 × ${lemonade}`]);
    });
  });
});
