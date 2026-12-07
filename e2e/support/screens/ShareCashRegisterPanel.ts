import { expect, type Locator, type Page } from '@playwright/test';

/** On the page of an open event: « Partager la caisse aux bénévoles », with its QR code, its link and the access code. */
export class ShareCashRegisterPanel {
  constructor(private readonly page: Page) {}

  /** The link is absolute, from the address the organizer reached the app at: it is what the QR code encodes. */
  async expectDisplayed(eventId: string, accessCode: string): Promise<void> {
    const panel = this.region();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('img', { name: 'QR code de la caisse bénévoles', exact: true })).toBeVisible();
    const url = new URL(`/caisse/${eventId}`, this.page.url()).href;
    await expect(panel.getByRole('link', { name: url, exact: true })).toHaveAttribute('href', url);
    await expect(panel.getByRole('button', { name: 'Copier le lien', exact: true })).toBeVisible();
    await expect(this.accessCode()).toHaveText(accessCode);
  }

  async expectAbsent(): Promise<void> {
    await expect(this.region()).toHaveCount(0);
  }

  async linkAddress(): Promise<string> {
    const href = await this.region().getByRole('link').getAttribute('href');
    expect(href, 'the link to the volunteer cash register').not.toBeNull();
    return href ?? '';
  }

  async followTheLink(): Promise<void> {
    await this.region().getByRole('link').click();
  }

  private region(): Locator {
    return this.page.getByRole('region', { name: 'Partager la caisse aux bénévoles', exact: true });
  }

  // The code is a <dl>: a definition has no accessible name of its own, so it is found next to its term.
  private accessCode(): Locator {
    return this.region()
      .getByRole('term')
      .filter({ hasText: /^Code d'accès bénévoles$/ })
      .locator('xpath=following-sibling::dd[1]');
  }
}
