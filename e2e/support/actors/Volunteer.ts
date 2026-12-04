import type { Page } from '@playwright/test';
import { VolunteerCashRegisterScreen } from '../screens/VolunteerCashRegisterScreen';

/** A volunteer at the stand, on their phone. Never logged in as the organizer. */
export class Volunteer {
  private readonly cashRegisterScreen: VolunteerCashRegisterScreen;

  constructor(page: Page) {
    this.cashRegisterScreen = new VolunteerCashRegisterScreen(page);
  }

  /** `path` as the organizer shares it, by QR code or by link: `/caisse/{eventId}`. */
  async scansTheCashRegisterQrCode(path: string): Promise<void> {
    await this.cashRegisterScreen.open(path);
  }

  async isToldTheCashRegisterIsSoonAvailable(): Promise<void> {
    await this.cashRegisterScreen.expectSoonAvailable();
  }
}
