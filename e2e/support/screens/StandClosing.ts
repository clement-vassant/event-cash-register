import { expect, type Locator, type Page } from '@playwright/test';

/** Under the status of an open event: « Clôturer la buvette », its dialog « Clôturer la buvette ? », and what it says once done. */
export class StandClosing {
  constructor(private readonly page: Page) {}

  /** « Clôturer la buvette »: the dialog shows, nothing is closed yet. */
  async ask(): Promise<void> {
    await this.closeButton().click();
  }

  /** « Clôturer la buvette », in the dialog. */
  async confirm(): Promise<void> {
    await this.dialog().getByRole('button', { name: 'Clôturer la buvette', exact: true }).click();
  }

  /** « Garder la buvette ouverte », in the dialog. */
  async keepOpen(): Promise<void> {
    await this.dialog().getByRole('button', { name: 'Garder la buvette ouverte', exact: true }).click();
  }

  /** What the dialog warns about, before « Clôturer la buvette ». */
  async expectWarning(warning: string): Promise<void> {
    await expect(this.dialog().getByText(warning, { exact: true })).toBeVisible();
  }

  async expectOffered(): Promise<void> {
    await expect(this.closeButton()).toBeVisible();
    await expect(this.dialog()).toHaveCount(0);
  }

  async expectNotOffered(): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
    await expect(this.closeButton()).toHaveCount(0);
  }

  async expectClosedAnnouncement(): Promise<void> {
    await expect(this.page.getByRole('status').filter({ hasText: /^La buvette est clôturée\.$/ })).toBeVisible();
  }

  /** « Clôturée le 13/06/2027 à 23:10 »: the time it was closed at is the server's, only its shape is checked. */
  async expectClosedAtATime(): Promise<void> {
    await expect(this.page.getByText(/^Clôturée le \d{2}\/\d{2}\/\d{4} à \d{2}:\d{2}$/)).toBeVisible();
  }

  private closeButton(): Locator {
    return this.page.getByRole('button', { name: 'Clôturer la buvette', exact: true });
  }

  private dialog(): Locator {
    return this.page.getByRole('dialog', { name: 'Clôturer la buvette ?', exact: true });
  }
}
