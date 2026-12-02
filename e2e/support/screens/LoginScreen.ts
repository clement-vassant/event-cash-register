import { expect, type Page } from '@playwright/test';

/** `/admin/login`: the organizer's login page. */
export class LoginScreen {
  constructor(private readonly page: Page) {}

  async logIn(password: string): Promise<void> {
    await this.page.goto('/admin/login');
    await this.page.getByLabel('Mot de passe').fill(password);
    await this.page.getByRole('button', { name: 'Se connecter' }).click();
  }

  async expectDisplayed(): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/login$/);
    await expect(this.page.getByRole('heading', { name: 'Connexion organisateur' })).toBeVisible();
    await expect(this.page.getByLabel('Mot de passe')).toBeVisible();
  }
}
