import { expect, type Locator, type Page } from '@playwright/test';

/**
 * The shell around every screen: the top app bar, with the application name and the
 * light / dark theme toggle. The toggle's accessible name says what it will do, so it
 * also tells which theme is displayed.
 */
export class AppShellScreen {
  private readonly switchToDarkButton: Locator;
  private readonly switchToLightButton: Locator;

  constructor(private readonly page: Page) {
    const topAppBar = page.getByRole('banner');
    this.switchToDarkButton = topAppBar.getByRole('button', { name: 'Activer le thème sombre' });
    this.switchToLightButton = topAppBar.getByRole('button', { name: 'Activer le thème clair' });
  }

  async open(): Promise<void> {
    await this.page.goto('/');
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async switchToDarkTheme(): Promise<void> {
    await this.switchToDarkButton.click();
  }

  async expectLightTheme(): Promise<void> {
    await expect(this.switchToDarkButton).toBeVisible();
    await expect(this.page.locator('html')).toHaveAttribute('data-color-scheme', 'light');
  }

  async expectDarkTheme(): Promise<void> {
    await expect(this.switchToLightButton).toBeVisible();
    // The attribute is the theme's colour scheme selector: it is what paints the dark colours.
    await expect(this.page.locator('html')).toHaveAttribute('data-color-scheme', 'dark');
  }
}
