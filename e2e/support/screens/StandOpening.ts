import { expect, type Locator, type Page } from '@playwright/test';

/** Under the status of the event page: « Ouvrir la buvette », its confirmation in place, and what it says once done. */
export class StandOpening {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.ask();
    await this.confirm();
  }

  /** « Ouvrir la buvette »: the confirmation shows, nothing is opened yet. */
  async ask(): Promise<void> {
    await this.openButton().click();
  }

  async confirm(): Promise<void> {
    await this.confirmation().getByRole('button', { name: 'Ouvrir', exact: true }).click();
  }

  /** What the confirmation warns about, before « Ouvrir ». */
  async expectWarning(warning: string): Promise<void> {
    await expect(this.confirmation().getByText(warning, { exact: true })).toBeVisible();
  }

  async cancel(): Promise<void> {
    await this.openButton().click();
    await this.confirmation().getByRole('button', { name: 'Annuler', exact: true }).click();
  }

  async expectOffered(): Promise<void> {
    await expect(this.openButton()).toBeVisible();
    await expect(this.confirmation()).toHaveCount(0);
  }

  /** No button, and the page says why. */
  async expectNotOffered(reason: string): Promise<void> {
    await expect(this.page.getByText(reason, { exact: true })).toBeVisible();
    await expect(this.openButton()).toHaveCount(0);
  }

  async expectNotOfferedAnyMore(): Promise<void> {
    await expect(this.openButton()).toHaveCount(0);
  }

  async expectOpenedAnnouncement(): Promise<void> {
    await expect(this.page.getByRole('status').filter({ hasText: /^La buvette est ouverte\.$/ })).toBeVisible();
  }

  private openButton(): Locator {
    return this.page.getByRole('button', { name: 'Ouvrir la buvette', exact: true });
  }

  private confirmation(): Locator {
    return this.page.getByRole('group', { name: 'Ouvrir la buvette ?', exact: true });
  }
}
