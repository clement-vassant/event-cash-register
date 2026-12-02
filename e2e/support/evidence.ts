import { type Page, test } from '@playwright/test';

/**
 * Attaches a named screenshot to the HTML report, so a reviewer can check a business
 * outcome at a glance ("then the event is listed"). Videos and traces are recorded for
 * every test by the config; this adds the key moments in the business language.
 */
export async function captureEvidence(page: Page, moment: string): Promise<void> {
  await test.info().attach(moment, {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
}
