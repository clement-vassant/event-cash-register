import type { Page } from '@playwright/test';
import { LoginScreen } from '../screens/LoginScreen';
import { NewEventScreen } from '../screens/NewEventScreen';

/** Someone who is not logged in as the organizer. */
export class Visitor {
  private readonly loginScreen: LoginScreen;
  private readonly newEventScreen: NewEventScreen;

  constructor(page: Page) {
    this.loginScreen = new LoginScreen(page);
    this.newEventScreen = new NewEventScreen(page);
  }

  async opensTheNewEventPage(): Promise<void> {
    await this.newEventScreen.open();
  }

  async seesTheLoginPage(): Promise<void> {
    await this.loginScreen.expectDisplayed();
  }
}
