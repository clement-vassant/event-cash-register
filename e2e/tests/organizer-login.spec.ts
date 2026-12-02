import { test } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { captureEvidence } from '../support/evidence';

/**
 * The organizer's login to the admin (stateless session token, kept by the tab), described in
 * docs/use-cases.md (UC1, Organizer login). Not a use case class of its own: the back proves the token rules
 * (`OrganizerSessionApiTest`), the screen tests prove each front reaction (`RequireOrganizer.test.tsx`,
 * `LoginPage.test.tsx`, `AdminLayout.test.tsx`); here, the journeys through the real stack.
 */
test.describe('OrganizerLogin', () => {
  const villageFair = {
    date: '2027-06-14',
    cashFloatCents: 15000,
    volunteerAccessCode: '4821',
  };

  test('A1.6 organizer logs in with the right password and reaches the admin', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given the organizer is on the login page
    // When they type the organizer password
    await organizer.logsInToTheAdmin();

    // Then they reach the admin, on the new event form, and can log out
    await organizer.seesTheAdmin();
    await captureEvidence(page, 'then the organizer reaches the admin');
  });

  test('A1.7 organizer stays on the login page with a wrong password', async ({ page }) => {
    const organizer = new Organizer(page);

    // Given the organizer is on the login page
    // When they type a wrong password
    await organizer.logsInWith('not-the-organizer-password');

    // Then they are told the password is wrong, the field is emptied, and they stay on the login page
    await organizer.isToldThePasswordIsWrong();
    await organizer.seesTheLoginPage();
    await organizer.isNotToldTheSessionExpired();
    await captureEvidence(page, 'then the wrong password is refused and the organizer stays on the login page');
  });

  test('A1.8 organizer opening an admin page without a session comes back to it after login', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    // Given an event prepared earlier, and a tab that holds no session
    const eventId = await organizer.hasPreparedAnEventInAnEarlierSession({ name, ...villageFair });

    // When the organizer opens the event page, with a query string
    await organizer.opensTheEventPage(eventId, '?from=menu');

    // Then they are asked for the password, without being told a session expired
    await organizer.seesTheLoginPage();
    await organizer.isNotToldTheSessionExpired();
    await captureEvidence(page, 'then the organizer is asked for the password');

    // When they log in
    await organizer.logsInAgain();

    // Then they land back on the exact page they asked for, query string included
    await organizer.isBackOnTheEventPage(eventId, '?from=menu', name);
    await captureEvidence(page, 'then the organizer is back on the event page they asked for');
  });

  test('A1.9 organizer whose session is refused while reading an event logs in again and comes back to it', async ({
    page,
  }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    // Given the organizer is on an event page, and their session token is no longer accepted
    await organizer.isLoggedIn();
    const eventId = await organizer.hasPreparedAnEvent({ name, ...villageFair });
    await organizer.opensTheEventPage(eventId, '?from=menu');
    await organizer.isBackOnTheEventPage(eventId, '?from=menu', name);
    await organizer.hasASessionTokenNoLongerAccepted();

    // When they reload the event page
    await organizer.reloadsTheEventPage();

    // Then they are sent to the login page and told their session expired
    await organizer.seesTheLoginPage();
    await organizer.isToldTheSessionExpired();
    await captureEvidence(page, 'then the organizer is told the session expired, on the login page');

    // When they log in again
    await organizer.logsInAgain();

    // Then they are back on the event page, query string included
    await organizer.isBackOnTheEventPage(eventId, '?from=menu', name);
    await captureEvidence(page, 'then the organizer is back on the event page after logging in again');
  });

  test('A1.10 organizer whose session is refused while preparing an event logs in again and comes back to the form', async ({
    page,
  }) => {
    const organizer = new Organizer(page);

    // Given the organizer is logged in, and their session token is no longer accepted
    await organizer.isLoggedIn();
    await organizer.hasASessionTokenNoLongerAccepted();

    // When they prepare an event
    await organizer.preparesAnEvent({
      name: uniqueName('Fête du village'),
      date: '2027-06-14',
      cashFloat: '150,00',
      volunteerAccessCode: '4821',
    });

    // Then they are sent to the login page and told their session expired
    await organizer.seesTheLoginPage();
    await organizer.isToldTheSessionExpired();
    await captureEvidence(page, 'then the organizer is told the session expired instead of preparing the event');

    // When they log in again
    await organizer.logsInAgain();

    // Then they are back on the new event form
    await organizer.seesTheAdmin();
    await captureEvidence(page, 'then the organizer is back on the new event form');
  });

  test('A1.11 organizer who logged out is asked for the password again on an admin page', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    // Given the organizer is logged in to the admin, and an event is prepared
    const eventId = await organizer.hasPreparedAnEventInAnEarlierSession({ name, ...villageFair });
    await organizer.logsInToTheAdmin();

    // When they log out
    await organizer.logsOut();

    // Then they are on the login page, without being told a session expired
    await organizer.seesTheLoginPage();
    await organizer.isNotToldTheSessionExpired();
    await captureEvidence(page, 'then the organizer is logged out, on the login page');

    // When they open the event page
    await organizer.opensTheEventPage(eventId);

    // Then they are asked for the password again
    await organizer.seesTheLoginPage();
    await captureEvidence(page, 'then the organizer is asked for the password again');
  });
});
