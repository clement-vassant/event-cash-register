import { expect, type Page } from '@playwright/test';

/** The banner on top of every admin page, once the organizer is logged in. */
export class AdminBanner {
  constructor(private readonly page: Page) {}

  async expectDisplayed(): Promise<void> {
    await expect(this.logOutButton()).toBeVisible();
  }

  /** Shown on every admin page but « Mes événements » itself. */
  async backToMyEvents(): Promise<void> {
    await this.page.getByRole('banner').getByRole('link', { name: 'Retour à mes événements', exact: true }).click();
  }

  async logOut(): Promise<void> {
    await this.logOutButton().click();
  }

  private logOutButton() {
    return this.page.getByRole('button', { name: 'Se déconnecter' });
  }
}
