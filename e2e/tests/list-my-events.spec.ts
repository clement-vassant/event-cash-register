import { Organizer } from '../support/actors/Organizer';
import { Visitor } from '../support/actors/Visitor';
import { isoDateInDays, uniqueName } from '../support/data';
import { and, given, test, then, when } from '../support/evidence';

/**
 * List my events: the examples of docs/use-cases/list-my-events.md that a user sees.
 * The full order (same date, by name, then by id), the isolation between associations and the refusals are
 * proven by ListMyEventsTest and the integration tests; the empty list and the unreachable server by
 * MyEventsPage.test.tsx. The e2e database is shared and never reset: these journeys only check their own
 * uniquely named events, and their order relative to one another.
 */
test.describe('ListMyEvents', () => {
  const villageFair = {
    date: '2027-06-14',
    cashFloatCents: 15000,
    volunteerAccessCode: '4821',
  };

  test('organizer lands on « Mes événements » after logging in', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    await given('the association has an event in preparation on 14/06/2027', async () => {
      await organizer.hasPreparedAnEventInAnEarlierSession({ name, ...villageFair });
    });

    await when('the organizer logs in to the admin', async () => {
      await organizer.logsInToTheAdmin();
    });

    await then(page, 'they land on « Mes événements », with « Se déconnecter »', async () => {
      await organizer.seesMyEvents();
    });

    await and(page, 'the event is listed with its name, its date and its status', async () => {
      await organizer.seesInMyEvents({ name, date: 'lundi 14 juin 2027', status: 'En préparation' });
    });
  });

  test('organizer prepares an event from « Mes événements », finds it in the list and opens it', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Kermesse');

    await given('the organizer is logged in, on « Mes événements », which already lists an event', async () => {
      await organizer.isLoggedIn();
      await organizer.hasPreparedAnEvent({ name: uniqueName('Fête du village'), ...villageFair });
      await organizer.opensMyEvents();
      await organizer.seesMyEvents();
    });

    await when('they click « Nouvel événement », fill in the form and confirm', async () => {
      await organizer.preparesAnEventFromMyEvents({
        name,
        date: '2027-06-20',
        cashFloat: '100,00',
        volunteerAccessCode: '1234',
      });
    });

    await then(page, 'they land on the page of the new event', async () => {
      await organizer.seesTheEventPage({
        name,
        status: 'En préparation',
        date: 'dimanche 20 juin 2027',
        cashFloat: '100,00 €',
      });
    });

    await when('they click « Retour à mes événements »', async () => {
      await organizer.goesBackToMyEvents();
    });

    await then(page, 'the new event is in the list, with its date and its status', async () => {
      await organizer.seesMyEvents();
      await organizer.seesInMyEvents({ name, date: 'dimanche 20 juin 2027', status: 'En préparation' });
    });

    await when('they click the event', async () => {
      await organizer.opensTheEventFromMyEvents(name);
    });

    await then(page, 'its event page opens', async () => {
      await organizer.seesTheEventPage({
        name,
        status: 'En préparation',
        date: 'dimanche 20 juin 2027',
        cashFloat: '100,00 €',
      });
    });
  });

  test('organizer sees upcoming events first, the nearest first, then past events', async ({ page }) => {
    const organizer = new Organizer(page);
    const nearUpcoming = uniqueName('Marché de Noël');
    const farUpcoming = uniqueName('Fête de l’école');
    const past = uniqueName('Vide-grenier');

    await given('the association has an event in a month, one in a year and a half, and one a month ago', async () => {
      await organizer.isLoggedIn();
      await organizer.hasPreparedAnEvent({ ...villageFair, name: farUpcoming, date: isoDateInDays(540) });
      await organizer.hasPreparedAnEvent({ ...villageFair, name: past, date: isoDateInDays(-30) });
      await organizer.hasPreparedAnEvent({ ...villageFair, name: nearUpcoming, date: isoDateInDays(30) });
    });

    await when('the organizer opens « Mes événements »', async () => {
      await organizer.opensMyEvents();
    });

    await then(page, 'the event in a month comes first, then the one in a year and a half, then the past one', async () => {
      await organizer.seesMyEvents();
      await organizer.seesMyEventsInThisOrder([nearUpcoming, farUpcoming, past]);
    });
  });

  test('organizer goes back to « Mes événements » from an event page', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    await given('the organizer is on the page of an event', async () => {
      await organizer.isLoggedIn();
      const eventId = await organizer.hasPreparedAnEvent({ name, ...villageFair });
      await organizer.opensTheEventPage(eventId);
      await organizer.seesTheEventPage({
        name,
        status: 'En préparation',
        date: 'lundi 14 juin 2027',
        cashFloat: '150,00 €',
      });
    });

    await when('they click « Retour à mes événements »', async () => {
      await organizer.goesBackToMyEvents();
    });

    await then(page, 'they are back on the list, which holds the event', async () => {
      await organizer.seesMyEvents();
      await organizer.seesInMyEvents({ name, date: 'lundi 14 juin 2027', status: 'En préparation' });
    });
  });

  test('organizer sees an event whose stand is open as « Ouverte »', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    await given('the association has an event on 14/06/2027 whose stand is open', async () => {
      await organizer.isLoggedIn();
      const eventId = await organizer.hasPreparedAnEvent({ name, ...villageFair });
      await organizer.hasAddedAnItemToTheMenu(eventId, { name: 'Lemonade 25 cl', category: 'DRINK', priceCents: 200 });
      await organizer.hasOpenedTheStand(eventId);
    });

    await when('the organizer opens « Mes événements »', async () => {
      await organizer.opensMyEvents();
    });

    await then(page, 'the event is listed as « Ouverte »', async () => {
      await organizer.seesMyEvents();
      await organizer.seesInMyEvents({ name, date: 'lundi 14 juin 2027', status: 'Ouverte' });
    });
  });

  test('visitor opening « Mes événements » is sent to the login page', async ({ page }) => {
    const visitor = new Visitor(page);

    await given('a visitor who is not logged in', async () => {});

    await when('they open « Mes événements »', async () => {
      await visitor.opensMyEvents();
    });

    await then(page, 'they are sent to the login page', async () => {
      await visitor.seesTheLoginPage();
    });
  });
});
