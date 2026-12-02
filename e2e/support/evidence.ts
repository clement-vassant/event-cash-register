import { type Page, test } from '@playwright/test';

/**
 * Given / When / Then as Playwright steps: the HTML report and the test book posted on the
 * pull request show each step, and each Then (or And) keeps a screenshot of what the person
 * sees at that moment. Videos and traces are recorded for every test by the config.
 */
export function given(situation: string, body: () => Promise<void>): Promise<void> {
  return test.step(`Given ${situation}`, body);
}

export function when(action: string, body: () => Promise<void>): Promise<void> {
  return test.step(`When ${action}`, body);
}

export function then(page: Page, outcome: string, body: () => Promise<void>): Promise<void> {
  return outcomeStep(page, `Then ${outcome}`, body);
}

export function and(page: Page, outcome: string, body: () => Promise<void>): Promise<void> {
  return outcomeStep(page, `And ${outcome}`, body);
}

async function outcomeStep(page: Page, title: string, body: () => Promise<void>): Promise<void> {
  await test.step(title, async () => {
    await body();
    await test.info().attach(title, {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    });
  });
}
