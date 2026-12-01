import { expect, test } from '@playwright/test';
import { apiUrl } from '../support/environment';
import { captureEvidence } from '../support/evidence';

/**
 * Smoke: the stack is up and wired together. Not a use case, just the safety net
 * that tells a failing use case spec apart from a stack that did not start.
 */
test.describe('Smoke', () => {
  test('the backend reports itself healthy', async ({ request }) => {
    const response = await request.get(`${apiUrl}/actuator/health`);

    expect(response.ok()).toBeTruthy();
    expect(await response.json()).toMatchObject({ status: 'UP' });
  });

  test('the cash register web app loads', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    const response = await page.goto('/');

    expect(response?.ok()).toBeTruthy();
    await expect(page.locator('#root')).not.toBeEmpty();
    expect(errors).toEqual([]);
    await captureEvidence(page, 'the home screen is displayed');
  });
});
