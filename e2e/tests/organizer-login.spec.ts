import { test } from '@playwright/test';
import { Organizer } from '../support/actors/Organizer';
import { uniqueName } from '../support/data';
import { given, then, when } from '../support/evidence';

/**
 * The organizer's login to the admin (stateless session token, kept by the tab), described in
 * docs/use-cases.md (UC1, Organizer login). Not a use case class of its own: the back proves the token rules
 * (`OrganizerSessionIntegrationTest`), the screen tests prove each front reaction (`RequireOrganizer.test.tsx`,
 * `LoginPage.test.tsx`, `AdminLayout.test.tsx`); here, the journeys through the real stack.
 */
test.describe('OrganizerLogin', () => {
  const villageFair = {
    date: '2027-06-14',
    cashFloatCents: 15000,
    volunteerAccessCode: '4821',
  };

  test('organizer logs in with the right password and reaches the admin', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('the organizer is on the login page', async () => {});

    await when('they type the organizer password', async () => {
      await organizer.logsInToTheAdmin();
    });

    await then(page, 'they reach the admin, on the new event form, and can log out', async () => {
      await organizer.seesTheAdmin();
    });
  });

  test('organizer stays on the login page with a wrong password', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('the organizer is on the login page', async () => {});

    await when('they type a wrong password', async () => {
      await organizer.logsInWith('not-the-organizer-password');
    });

    await then(page, 'they are told the password is wrong, the field is emptied, and they stay on the login page', async () => {
      await organizer.isToldThePasswordIsWrong();
      await organizer.seesTheLoginPage();
      await organizer.isNotToldTheSessionExpired();
    });
  });

  test('organizer opening an admin page without a session comes back to it after login', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    const eventId = await given('an event prepared earlier, and a tab that holds no session', async () =>
      organizer.hasPreparedAnEventInAnEarlierSession({ name, ...villageFair }),
    );

    await when('the organizer opens the event page, with a query string', async () => {
      await organizer.opensTheEventPage(eventId, '?from=menu');
    });

    await then(page, 'they are asked for the password, without being told a session expired', async () => {
      await organizer.seesTheLoginPage();
      await organizer.isNotToldTheSessionExpired();
    });

    await when('they log in', async () => {
      await organizer.logsInAgain();
    });

    await then(page, 'they land back on the exact page they asked for, query string included', async () => {
      await organizer.isBackOnTheEventPage(eventId, '?from=menu', name);
    });
  });

  test('organizer whose session is refused while reading an event logs in again and comes back to it', async ({
    page,
  }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    const eventId = await given(
      'the organizer is on an event page, and their session token is no longer accepted',
      async () => {
        await organizer.isLoggedIn();
        const id = await organizer.hasPreparedAnEvent({ name, ...villageFair });
        await organizer.opensTheEventPage(id, '?from=menu');
        await organizer.isBackOnTheEventPage(id, '?from=menu', name);
        await organizer.hasASessionTokenNoLongerAccepted();
        return id;
      },
    );

    await when('they reload the event page', async () => {
      await organizer.reloadsTheEventPage();
    });

    await then(page, 'they are sent to the login page and told their session expired', async () => {
      await organizer.seesTheLoginPage();
      await organizer.isToldTheSessionExpired();
    });

    await when('they log in again', async () => {
      await organizer.logsInAgain();
    });

    await then(page, 'they are back on the event page, query string included', async () => {
      await organizer.isBackOnTheEventPage(eventId, '?from=menu', name);
    });
  });

  test('organizer whose session is refused while preparing an event logs in again and comes back to the form', async ({
    page,
  }) => {
    const organizer = new Organizer(page);

    await given('the organizer is logged in, and their session token is no longer accepted', async () => {
      await organizer.isLoggedIn();
      await organizer.hasASessionTokenNoLongerAccepted();
    });

    await when('they prepare an event', async () => {
      await organizer.preparesAnEvent({
        name: uniqueName('Fête du village'),
        date: '2027-06-14',
        cashFloat: '150,00',
        volunteerAccessCode: '4821',
      });
    });

    await then(page, 'they are sent to the login page and told their session expired', async () => {
      await organizer.seesTheLoginPage();
      await organizer.isToldTheSessionExpired();
    });

    await when('they log in again', async () => {
      await organizer.logsInAgain();
    });

    await then(page, 'they are back on the new event form', async () => {
      await organizer.seesTheAdmin();
    });
  });

  test('organizer who logged out is asked for the password again on an admin page', async ({ page }) => {
    const organizer = new Organizer(page);
    const name = uniqueName('Fête du village');

    const eventId = await given('the organizer is logged in to the admin, and an event is prepared', async () => {
      const id = await organizer.hasPreparedAnEventInAnEarlierSession({ name, ...villageFair });
      await organizer.logsInToTheAdmin();
      return id;
    });

    await when('they log out', async () => {
      await organizer.logsOut();
    });

    await then(page, 'they are on the login page, without being told a session expired', async () => {
      await organizer.seesTheLoginPage();
      await organizer.isNotToldTheSessionExpired();
    });

    await when('they open the event page', async () => {
      await organizer.opensTheEventPage(eventId);
    });

    await then(page, 'they are asked for the password again', async () => {
      await organizer.seesTheLoginPage();
    });
  });
});
