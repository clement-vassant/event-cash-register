import type { Page } from '@playwright/test';
import { AppShellScreen } from '../screens/AppShellScreen';

/** The organizer prepares the event and reads the till from a laptop. */
export class Organizer {
  private readonly appShell: AppShellScreen;

  constructor(page: Page) {
    this.appShell = new AppShellScreen(page);
  }

  async opensTheApp(): Promise<void> {
    await this.appShell.open();
  }

  async switchesToDarkMode(): Promise<void> {
    await this.appShell.switchToDarkTheme();
  }

  async reloadsTheApp(): Promise<void> {
    await this.appShell.reload();
  }

  async seesTheLightTheme(): Promise<void> {
    await this.appShell.expectLightTheme();
  }

  async seesTheDarkTheme(): Promise<void> {
    await this.appShell.expectDarkTheme();
  }
}
