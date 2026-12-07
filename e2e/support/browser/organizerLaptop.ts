import { devices, type Page } from '@playwright/test';
import { test } from '../evidence';

/**
 * For a journey with two people: `page` is the volunteer's phone (the project of a `@volunteer` test), and
 * `organizerPage` the organizer's laptop, a browser context of its own, so nothing the organizer keeps
 * (session, storage) reaches the phone. Only `page` is filmed and captioned: it is the subject of the journey.
 */
export const testWithTheOrganizerLaptop = test.extend<{ organizerPage: Page }>({
  organizerPage: async ({ browser, baseURL, locale, timezoneId }, use) => {
    const context = await browser.newContext({
      baseURL,
      locale,
      timezoneId,
      viewport: devices['Desktop Chrome'].viewport,
    });
    await use(await context.newPage());
    await context.close();
  },
});
