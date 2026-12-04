import { expect, type Page } from '@playwright/test';

/** `/caisse/{eventId}`: the volunteer cash register, reached by the QR code of an open event. */
export class VolunteerCashRegisterScreen {
  constructor(private readonly page: Page) {}

  async open(path: string): Promise<void> {
    await this.page.goto(path);
  }

  async expectSoonAvailable(): Promise<void> {
    await expect(this.page).toHaveURL(/\/caisse\/[0-9a-f-]{36}$/);
    await expect(this.page.getByRole('heading', { level: 1, name: 'Caisse bénévoles', exact: true })).toBeVisible();
    await expect(
      this.page.getByRole('status').filter({ hasText: /^La caisse sera bientôt disponible\.$/ }),
    ).toBeVisible();
  }
}
