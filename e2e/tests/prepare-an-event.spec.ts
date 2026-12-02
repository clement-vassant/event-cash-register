import { test } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { Visitor } from '../support/actors/Visitor';
import { uniqueName } from '../support/data';
import { and, given, then, when } from '../support/evidence';

/**
 * UC1, prepare an event: the expected behaviours of docs/use-cases.md (UC1) that a user sees.
 * Every rule permutation (name length, code format, zero cash float...) is proven by PrepareAnEventTest:
 * here, one journey per behaviour, through the real stack.
 */
test.describe('PrepareAnEvent', () => {
  test('organizer prepares an event from the admin', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    await given('the organizer is logged in to the admin', async () => {
      await organizer.logsInToTheAdmin();
    });

    await when('they fill in « Nouvel événement » and confirm', async () => {
      await organizer.preparesAnEvent({ name, date: '2027-06-14', cashFloat: '150,00', volunteerAccessCode: '4821' });
    });

    await then(page, 'they land on the event page: in preparation, cash float 150,00 €, empty menu', async () => {
      await organizer.seesTheEventPage({
        name,
        status: 'En préparation',
        date: 'lundi 14 juin 2027',
        cashFloat: '150,00 €',
      });
      await organizer.seesAnEmptyMenu();
    });
  });

  test('organizer sees an error for a negative cash float', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('the organizer is logged in', async () => {
      await organizer.isLoggedIn();
    });

    await when('they prepare an event with a cash float of -10,00 €', async () => {
      await organizer.preparesAnEvent({
        name: uniqueName('Fête du village'),
        date: '2027-06-14',
        cashFloat: '-10,00',
        volunteerAccessCode: '4821',
      });
    });

    await then(page, 'the form shows the cash float error and no event is created', async () => {
      await organizer.seesTheFieldError('cashFloat', 'Le fond de caisse ne peut pas être négatif.');
      await organizer.staysOnTheNewEventForm();
    });
  });

  test('organizer sees an error for a missing name or an invalid access code', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('the organizer is logged in', async () => {
      await organizer.isLoggedIn();
    });

    await when('they leave the name empty and type the access code « 12 »', async () => {
      await organizer.preparesAnEvent({ name: '', date: '2027-06-14', cashFloat: '150,00', volunteerAccessCode: '12' });
    });

    await then(page, 'each faulty field shows its message, at the same time', async () => {
      await organizer.seesTheFieldError('name', "Le nom de l'événement est obligatoire.");
      await organizer.seesTheFieldError('volunteerAccessCode', "Le code d'accès doit contenir 4 à 6 chiffres.");
      await organizer.seesNoErrorOn('date');
      await organizer.seesNoErrorOn('cashFloat');
      await organizer.staysOnTheNewEventForm();
    });

    await and(page, 'the other values typed are kept', async () => {
      await organizer.seesWhatTheyTyped('date', '2027-06-14');
      await organizer.seesWhatTheyTyped('cashFloat', '150,00');
      await organizer.seesWhatTheyTyped('volunteerAccessCode', '12');
    });
  });

  test('organizer finds the access code on the event page', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    const eventId = await given('the organizer has prepared an event with the access code 4821', async () => {
      await organizer.isLoggedIn();
      return organizer.hasPreparedAnEvent({
        name,
        date: '2027-06-14',
        cashFloatCents: 15000,
        volunteerAccessCode: '4821',
      });
    });

    await when('they open the event page', async () => {
      await organizer.opensTheEventPage(eventId);
    });

    await then(page, 'they find the access code there, in clear', async () => {
      await organizer.seesTheEventPage({
        name,
        status: 'En préparation',
        date: 'lundi 14 juin 2027',
        cashFloat: '150,00 €',
      });
      await organizer.seesTheVolunteerAccessCode('4821');
    });
  });

  test('visitor is sent to the login page', async ({ page }) => {
    const visitor = new Visitor(page);

    await given('a visitor who is not logged in', async () => {});

    await when('they open « Nouvel événement »', async () => {
      await visitor.opensTheNewEventPage();
    });

    await then(page, 'they are sent to the login page', async () => {
      await visitor.seesTheLoginPage();
    });
  });
});
