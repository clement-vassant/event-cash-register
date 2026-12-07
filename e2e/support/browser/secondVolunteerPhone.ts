import { devices, type Page } from '@playwright/test';
import { test } from '../evidence';

/**
 * For a journey with two volunteers at the counter: `page` is the first volunteer's phone (the project of a
 * `@volunteer` test), and `secondPhonePage` another phone, a browser context of its own, so nothing one phone keeps
 * (volunteer session, order in progress) reaches the other. Only `page` is filmed and captioned.
 */
export const testWithASecondVolunteerPhone = test.extend<{ secondPhonePage: Page }>({
  secondPhonePage: async ({ browser, baseURL, locale, timezoneId }, use) => {
    const context = await browser.newContext({ ...devices['Pixel 7'], baseURL, locale, timezoneId });
    await use(await context.newPage());
    await context.close();
  },
});
