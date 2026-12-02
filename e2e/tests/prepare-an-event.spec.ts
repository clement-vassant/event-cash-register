import { test } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { Visitor } from '../support/actors/Visitor';
import { uniqueName } from '../support/data';
import { captureEvidence } from '../support/evidence';

/**
 * UC1, prepare an event. Acceptance criteria: docs/acceptance/uc1-prepare-an-event.md.
 * Every rule permutation (name length, code format, zero cash float...) is proven by PrepareAnEventTest:
 * here, one journey per criterion, through the real stack.
 */
test.describe('PrepareAnEvent', () => {
  test('A1.1 organizer prepares an event from the admin', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    // Given the organizer is logged in to the admin
    await organizer.logsInToTheAdmin();

    // When they fill in « Nouvel événement » and confirm
    await organizer.preparesAnEvent({ name, date: '2027-06-14', cashFloat: '150,00', volunteerAccessCode: '4821' });

    // Then they land on the event page: in preparation, cash float 150,00 €, empty menu
    await organizer.seesTheEventPage({
      name,
      status: 'En préparation',
      date: 'lundi 14 juin 2027',
      cashFloat: '150,00 €',
    });
    await organizer.seesAnEmptyMenu();
    await captureEvidence(page, 'then the event page shows the event in preparation, its cash float and an empty menu');
  });

  test('A1.2 organizer sees an error for a negative cash float', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given the organizer is logged in
    await organizer.isLoggedIn();

    // When they prepare an event with a cash float of -10,00 €
    await organizer.preparesAnEvent({
      name: uniqueName('Fête du village'),
      date: '2027-06-14',
      cashFloat: '-10,00',
      volunteerAccessCode: '4821',
    });

    // Then the form shows the cash float error and no event is created
    await organizer.seesTheFieldError('cashFloat', 'Le fond de caisse ne peut pas être négatif.');
    await organizer.staysOnTheNewEventForm();
    await captureEvidence(page, 'then the form shows the cash float error and no event is created');
  });

  test('A1.3 organizer sees an error for a missing name or an invalid access code', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given the organizer is logged in
    await organizer.isLoggedIn();

    // When they leave the name empty and type the access code « 12 »
    await organizer.preparesAnEvent({ name: '', date: '2027-06-14', cashFloat: '150,00', volunteerAccessCode: '12' });

    // Then each faulty field shows its message, at the same time
    await organizer.seesTheFieldError('name', "Le nom de l'événement est obligatoire.");
    await organizer.seesTheFieldError('volunteerAccessCode', "Le code d'accès doit contenir 4 à 6 chiffres.");
    await organizer.seesNoErrorOn('date');
    await organizer.seesNoErrorOn('cashFloat');
    await organizer.staysOnTheNewEventForm();
    await captureEvidence(page, 'then the name and the access code each show their error');

    // And the other values typed are kept
    await organizer.seesWhatTheyTyped('date', '2027-06-14');
    await organizer.seesWhatTheyTyped('cashFloat', '150,00');
    await organizer.seesWhatTheyTyped('volunteerAccessCode', '12');
    await captureEvidence(page, 'then the other values typed are kept');
  });

  test('A1.4 organizer finds the access code on the event page', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    // Given the organizer has prepared an event with the access code 4821
    await organizer.isLoggedIn();
    const eventId = await organizer.hasPreparedAnEvent({
      name,
      date: '2027-06-14',
      cashFloatCents: 15000,
      volunteerAccessCode: '4821',
    });

    // When they open the event page
    await organizer.opensTheEventPage(eventId);

    // Then they find the access code there, in clear
    await organizer.seesTheEventPage({
      name,
      status: 'En préparation',
      date: 'lundi 14 juin 2027',
      cashFloat: '150,00 €',
    });
    await organizer.seesTheVolunteerAccessCode('4821');
    await captureEvidence(page, 'then the event page shows the volunteer access code');
  });

  test('A1.5 visitor is sent to the login page', async ({ page }) => {
    const visitor = new Visitor(page);

    // Given a visitor who is not logged in
    // When they open « Nouvel événement »
    await visitor.opensTheNewEventPage();

    // Then they are sent to the login page
    await visitor.seesTheLoginPage();
    await captureEvidence(page, 'then the visitor is on the login page');
  });
});
