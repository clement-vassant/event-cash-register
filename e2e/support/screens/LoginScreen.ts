import { expect, type Page } from '@playwright/test';

const SESSION_EXPIRED = 'Votre session a expiré, reconnectez-vous';

/** `/admin/login`: the organizer's login page. */
export class LoginScreen {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/admin/login');
  }

  /** Opens the login page, then logs in. */
  async logIn(password: string): Promise<void> {
    await this.open();
    await this.submitPassword(password);
  }

  /** Logs in from the login page already displayed, where the app has sent the organizer. */
  async submitPassword(password: string): Promise<void> {
    await this.expectDisplayed();
    await this.page.getByLabel('Mot de passe').fill(password);
    await this.page.getByRole('button', { name: 'Se connecter' }).click();
  }

  async expectDisplayed(): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/login$/);
    await expect(this.page.getByRole('heading', { name: 'Connexion organisateur' })).toBeVisible();
    await expect(this.page.getByLabel('Mot de passe')).toBeVisible();
  }

  /** The error is shown under the field and announced with it (aria-describedby); the field is emptied. */
  async expectWrongPassword(): Promise<void> {
    const password = this.page.getByLabel('Mot de passe');
    await expect(this.page.getByText('Mot de passe incorrect', { exact: true })).toBeVisible();
    await expect(password).toHaveAttribute('aria-invalid', 'true');
    await expect(password).toHaveAccessibleDescription('Mot de passe incorrect');
    await expect(password).toHaveValue('');
  }

  async expectSessionExpiredNotice(): Promise<void> {
    await expect(this.page.getByRole('status')).toHaveText(SESSION_EXPIRED);
  }

  async expectNoSessionExpiredNotice(): Promise<void> {
    await expect(this.page.getByText(SESSION_EXPIRED)).toHaveCount(0);
  }
}
