import type { Page } from '@playwright/test';
import { CashRegisterOrder, type OrderLine } from '../screens/CashRegisterOrder';
import { VolunteerCashRegisterScreen, type CashRegisterMenuItem } from '../screens/VolunteerCashRegisterScreen';

/** A volunteer at the stand, on their phone. Never logged in as the organizer. */
export class Volunteer {
  private readonly cashRegisterScreen: VolunteerCashRegisterScreen;
  private readonly order: CashRegisterOrder;

  constructor(page: Page) {
    this.cashRegisterScreen = new VolunteerCashRegisterScreen(page);
    this.order = new CashRegisterOrder(page);
  }

  // --- Given ---------------------------------------------------------------

  /** Follows the shared link, types the access code, and waits until the cash register of the event shows. */
  async hasEnteredTheCashRegister(address: string, accessCode: string, eventName: string): Promise<void> {
    await this.cashRegisterScreen.open(address);
    await this.cashRegisterScreen.enter(accessCode);
    await this.cashRegisterScreen.expectEntered(eventName);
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

  /** Taps « + » on the item, `times` times. */
  async addsToTheOrder(itemName: string, times = 1): Promise<void> {
    for (let tap = 0; tap < times; tap++) await this.order.add(itemName);
  }

  /** Taps « − » on the item once. */
  async takesOneOffTheOrder(itemName: string): Promise<void> {
    await this.order.takeOneOff(itemName);
  }

  /** With « + » and « − » on « Gobelets », never typing a figure. */
  async setsTheCupsOfTheOrderTo(cups: number): Promise<void> {
    await this.order.setCups(cups);
  }

  /** « Vider la commande », then « Vider ». */
  async clearsTheOrder(): Promise<void> {
    await this.order.askToClear();
    await this.order.confirmClear();
  }

  /** « Vider la commande », then « Annuler ». */
  async clearsTheOrderButCancels(): Promise<void> {
    await this.order.askToClear();
    await this.order.cancelClear();
  }

  // --- Then ----------------------------------------------------------------

  /** `amount` as the line reads it, priced by the API: `4,00 €`. */
  async seesTheOrderHolds(line: OrderLine & { amount?: string }): Promise<void> {
    await this.order.expectLine(line);
  }

  /** Exactly these items are in the order, each with its quantity. */
  async seesTheOrderHoldsOnly(lines: OrderLine[]): Promise<void> {
    await this.order.expectOnlyLines(lines);
  }

  async seesTheOrderHasCups(cups: number): Promise<void> {
    await this.order.expectCups(cups);
  }

  /** `total` as the order bar reads it, once priced: `8,50 €`. */
  async readsTheTotal(total: string): Promise<void> {
    await this.order.expectTotal(total);
  }

  async seesAnEmptyOrder(): Promise<void> {
    await this.order.expectEmpty();
  }

  async isNoLongerAskedToClearTheOrder(): Promise<void> {
    await this.order.expectNotClearing();
  }

  /** `deposit` as the cash register reads it: `1,00 €`. */
  async seesTheCupDeposit(deposit: string): Promise<void> {
    await this.order.expectCupDeposit(deposit);
  }

  async seesNoCups(): Promise<void> {
    await this.order.expectNoCups();
  }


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
