import type { Page } from '@playwright/test';
import { VolunteerCashRegisterScreen, type CashRegisterMenuItem } from '../screens/VolunteerCashRegisterScreen';

/** A volunteer at the stand, on their phone. Never logged in as the organizer. */
export class Volunteer {
  private readonly cashRegisterScreen: VolunteerCashRegisterScreen;

  constructor(page: Page) {
    this.cashRegisterScreen = new VolunteerCashRegisterScreen(page);
  }

  // --- When ----------------------------------------------------------------

  /** `address` as the organizer shares it, by QR code or by link: `/caisse/{eventId}`, or the absolute link. */
  async scansTheCashRegisterQrCode(address: string): Promise<void> {
    await this.cashRegisterScreen.open(address);
  }

  /** The address of the cash register of an event, as a QR code would carry it, whatever the state of the event. */
  async followsTheCashRegisterLinkOf(eventId: string): Promise<void> {
    await this.cashRegisterScreen.open(`/caisse/${encodeURIComponent(eventId)}`);
  }

  /** Types the code and taps « Entrer ». The outcome is checked by the Then. */
  async entersTheCashRegisterWith(accessCode: string): Promise<void> {
    await this.cashRegisterScreen.enter(accessCode);
  }

  /** Reloads the page, as after the phone went to sleep or the tab was reopened. */
  async comesBackToTheCashRegister(): Promise<void> {
    await this.cashRegisterScreen.reload();
  }

  // --- Then ----------------------------------------------------------------

  async isAskedForTheAccessCode(): Promise<void> {
    await this.cashRegisterScreen.expectAskingForTheAccessCode();
  }

  async isToldTheCodeIsWrong(): Promise<void> {
    await this.cashRegisterScreen.expectWrongCode();
  }

  async isToldTheStandIsNotOpenYet(): Promise<void> {
    await this.cashRegisterScreen.expectRefused("La buvette n'est pas encore ouverte.");
  }

  async isInTheCashRegisterOf(eventName: string): Promise<void> {
    await this.cashRegisterScreen.expectEntered(eventName);
  }

  /** `price` as the cash register reads it: `2,00 €`. */
  async seesTheMenu(items: CashRegisterMenuItem[]): Promise<void> {
    await this.cashRegisterScreen.expectMenu(items);
  }
}
