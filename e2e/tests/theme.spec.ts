import { Organizer } from '../support/actors/Organizer';
import { and, given, test, then, when } from '../support/evidence';

/**
 * Not a use case: the Material theme shared by every screen. The choice of theme is kept
 * in the browser, so it must survive a reload.
 */
test.describe('Theme', () => {
  test('the organizer can switch to dark mode and keeps it after a reload', async ({ page }) => {
    const organizer = new Organizer(page);

    await given('the organizer opens the app for the first time, in the light theme', async () => {
      await organizer.opensTheApp();
      await organizer.seesTheLightTheme();
    });

    await when('the organizer switches to dark mode', async () => {
      await organizer.switchesToDarkMode();
    });

    await then(page, 'the app is displayed in the dark theme', async () => {
      await organizer.seesTheDarkTheme();
    });

    await when('the organizer reloads the page', async () => {
      await organizer.reloadsTheApp();
    });

    await and(page, 'the app is still displayed in the dark theme', async () => {
      await organizer.seesTheDarkTheme();
    });
  });
});
