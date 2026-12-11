import type { Page } from '@playwright/test';
import { VolunteerApi, type SaleToRecord } from '../api/volunteerApi';
import { CashRegisterCancellation, type CancelledPaymentMethod } from '../screens/CashRegisterCancellation';
import { CashRegisterCupReturn } from '../screens/CashRegisterCupReturn';
import { CashRegisterOrder, type OrderLine } from '../screens/CashRegisterOrder';
import { CashRegisterPayment, type SaleAnswer } from '../screens/CashRegisterPayment';
import { VolunteerCashRegisterScreen, type CashRegisterMenuItem } from '../screens/VolunteerCashRegisterScreen';

/** A volunteer at the stand, on their phone. Never logged in as the organizer. */
export class Volunteer {
  private readonly cashRegisterScreen: VolunteerCashRegisterScreen;
  private readonly order: CashRegisterOrder;
  private readonly payment: CashRegisterPayment;
  private readonly cancellation: CashRegisterCancellation;
  private readonly cupReturn: CashRegisterCupReturn;
  private readonly api: VolunteerApi;

  constructor(page: Page) {
    this.api = new VolunteerApi(page);
    this.cancellation = new CashRegisterCancellation(page);
    this.cupReturn = new CashRegisterCupReturn(page);
    this.cashRegisterScreen = new VolunteerCashRegisterScreen(page);
    this.order = new CashRegisterOrder(page);
    this.payment = new CashRegisterPayment(page);
  }

  // --- Given ---------------------------------------------------------------

  /** Follows the shared link, types the access code, and waits until the cash register of the event shows. */
  async hasEnteredTheCashRegister(address: string, accessCode: string, eventName: string): Promise<void> {
    await this.cashRegisterScreen.open(address);
    await this.cashRegisterScreen.enter(accessCode);
    await this.cashRegisterScreen.expectEntered(eventName);
  }

  /**
   * Arrangement only: these sales were recorded at the counter earlier, through the API, from a phone of their own;
   * a cancelled one was cancelled right after it was recorded. The page is left as it is.
   */
  async hasRecordedTheseSalesEarlier(eventId: string, accessCode: string, sales: SaleToRecord[]): Promise<void> {
    await this.api.recordSales(eventId, accessCode, sales);
  }

  /** Arrangement only: these returned cups were refunded at the counter earlier, through the API. The page is left as it is. */
  async hasRefundedReturnedCupsEarlier(eventId: string, accessCode: string, cups: number): Promise<void> {
    await this.api.returnCups(eventId, accessCode, cups);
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

  /** « Espèces ». */
  async hasTheOrderPaidInCash(): Promise<void> {
    await this.payment.payInCash();
  }

  /** « Carte »: the amount to type on the payment terminal shows, nothing is recorded yet. */
  async choosesTheCardForTheOrder(): Promise<void> {
    await this.payment.chooseCard();
  }

  /** « Paiement accepté », once the terminal accepted the payment. */
  async confirmsThePaymentWasAccepted(): Promise<void> {
    await this.payment.confirmCardAccepted();
  }

  /** « Annuler » on the card step, as when the terminal refused the card. */
  async cancelsTheCardPayment(): Promise<void> {
    await this.payment.cancelCard();
  }

  /** « Réessayer », after the answer of a payment was lost. */
  async hasTheOrderPaidAgain(): Promise<void> {
    await this.payment.retry();
  }

  /** The phone loses the network right after its next payment reached the server: the sale is recorded, its answer lost. */
  async losesTheAnswerOfTheNextPayment(): Promise<void> {
    await this.payment.loseTheNextAnswer();
  }

  /** « Annuler la vente » next to « Vente enregistrée »: the volunteer is asked, nothing is cancelled yet. */
  async startsCancellingTheSale(): Promise<void> {
    await this.cancellation.ask();
  }

  /** « Annuler la vente » in the question. */
  async confirmsTheCancellation(): Promise<void> {
    await this.cancellation.confirm();
  }

  /** « Garder la vente » in the question. */
  async keepsTheSale(): Promise<void> {
    await this.cancellation.keep();
  }

  /** « Annuler la vente », then « Annuler la vente » in the question. */
  async cancelsTheSale(): Promise<void> {
    await this.cancellation.ask();
    await this.cancellation.confirm();
  }

  /** The phone loses the network right after its next cancellation reached the server: the sale is cancelled, its answer lost. */
  async losesTheAnswerOfTheNextCancellation(): Promise<void> {
    await this.cancellation.loseTheNextAnswer();
  }

  /** With « + » and « − » on « Gobelets rendus », never typing a figure. */
  async setsTheReturnedCupsTo(cups: number): Promise<void> {
    await this.cupReturn.setReturnedCups(cups);
  }

  /** « Rembourser la consigne »: the volunteer is asked, nothing is recorded yet. */
  async startsRefundingTheReturnedCups(): Promise<void> {
    await this.cupReturn.ask();
  }

  /** « Rembourser » in the question. */
  async confirmsTheRefund(): Promise<void> {
    await this.cupReturn.confirm();
  }

  /** « Annuler » in the question. */
  async doesNotRefundAfterAll(): Promise<void> {
    await this.cupReturn.keepCounting();
  }

  /** « Rembourser la consigne », then « Rembourser » in the question. */
  async refundsTheReturnedCups(): Promise<void> {
    await this.cupReturn.ask();
    await this.cupReturn.confirm();
  }

  /** The phone loses the network right after its next refund reached the server: the cup return is recorded, its answer lost. */
  async losesTheAnswerOfTheNextCupReturn(): Promise<void> {
    await this.cupReturn.loseTheNextAnswer();
  }

  // --- Then ----------------------------------------------------------------

  /** « Gobelets rendus », with the cup deposit refunded for each: `1,00 €`. */
  async isOfferedToReturnCups(cupDeposit: string): Promise<void> {
    await this.cupReturn.expectOffered(cupDeposit);
  }

  /** Neither « Gobelets rendus » nor « Rembourser la consigne ». */
  async isNotOfferedToReturnCups(): Promise<void> {
    await this.cupReturn.expectNotOffered();
  }

  async seesTheReturnedCupsAt(cups: number): Promise<void> {
    await this.cupReturn.expectReturnedCups(cups);
  }

  /** « Rembourser la consigne ». */
  async isOfferedToRefund(): Promise<void> {
    await this.cupReturn.expectRefundOffered();
  }

  async isNotOfferedToRefund(): Promise<void> {
    await this.cupReturn.expectRefundNotOffered();
  }

  /** « Rembourser la consigne de 2 gobelets ? ». */
  async isAskedWhetherToRefund(cups: number): Promise<void> {
    await this.cupReturn.expectAsked(cups);
  }

  async isNoLongerAskedWhetherToRefund(): Promise<void> {
    await this.cupReturn.expectNoLongerAsked();
  }

  async isToldTheCupReturnMayNotBeRecorded(): Promise<void> {
    await this.cupReturn.expectCupReturnMaybeNotRecorded();
  }

  /** « 2 gobelets rendus. Rendez 2,00 € au client. »: `amount` as the reminder reads it, `2,00 €`. */
  async readsWhatToGiveBackForTheCups(cups: number, amount: string): Promise<void> {
    await this.cupReturn.expectReminderToGiveBack(cups, amount);
  }

  async noLongerReadsWhatToGiveBackForTheCups(): Promise<void> {
    await this.cupReturn.expectNoReminder();
  }

  /** The phone asked once to refund `cups` returned cups, and the API refused it as the stand is closed (`StandClosed`). */
  async hasHadTheCupReturnRefusedAsTheStandIsClosed(cups: number): Promise<void> {
    await this.cupReturn.expectCupReturnRefusedAsTheStandIsClosed(cups);
  }

  /** The phone never asked the API to record a cup return. */
  hasRecordedNoCupReturn(): void {
    this.cupReturn.expectNoCupReturnSent();
  }

  /** The API recorded a cup return of `cups` returned cups, refunded `refundCents`, asked once. */
  async hasRecordedACupReturn(cupReturn: { cups: number; refundCents: number }): Promise<void> {
    await this.cupReturn.expectCupReturnRecorded(cupReturn);
  }

  /** The refund whose answer was lost and the one sent again recorded a single cup return. */
  async hasRecordedOneCupReturnAcrossTheRetry(cupReturn: { cups: number; refundCents: number }): Promise<void> {
    await this.cupReturn.expectOneCupReturnRecordedAcrossTheRetry(cupReturn);
  }

  /** « Annuler la vente » next to « Vente enregistrée ». */
  async isOfferedToCancelTheSale(): Promise<void> {
    await this.cancellation.expectOffered();
  }

  async isNotOfferedToCancelTheSale(): Promise<void> {
    await this.cancellation.expectNotOffered();
  }

  /** `amount` as the question reads it: `6,00 €`. */
  async isAskedWhetherToCancelTheSale(amount: string, paymentMethod: CancelledPaymentMethod): Promise<void> {
    await this.cancellation.expectAsked(amount, paymentMethod);
  }

  async isNoLongerAskedWhetherToCancelTheSale(): Promise<void> {
    await this.cancellation.expectNoLongerAsked();
  }

  /** « Cette vente est déjà annulée. » in the « Commande » bar, without « Annuler la vente ». */
  async isToldTheSaleIsAlreadyCancelled(): Promise<void> {
    await this.cancellation.expectAlreadyCancelled();
  }

  async isToldTheSaleMayNotBeCancelled(): Promise<void> {
    await this.cancellation.expectSaleMaybeNotCancelled();
  }

  /** « Vente annulée. Si le client a payé, … »: `amount` as the reminder reads it, `6,00 €`. */
  async readsWhatToGiveBack(amount: string, paymentMethod: CancelledPaymentMethod): Promise<void> {
    await this.cancellation.expectReminderToGiveBack(amount, paymentMethod);
  }

  async noLongerReadsWhatToGiveBack(): Promise<void> {
    await this.cancellation.expectNoReminder();
  }

  /** The phone never asked the API to cancel a sale. */
  hasCancelledNoSale(): void {
    this.cancellation.expectNoCancellationSent();
  }

  /** The API cancelled the sale `saleId`, asked once. */
  async hasCancelledTheSale(saleId: string): Promise<void> {
    await this.cancellation.expectSaleCancelled(saleId);
  }

  /** The cancellation whose answer was lost cancelled the sale `saleId`; the one sent again was refused, already cancelled. */
  async hasCancelledTheSaleOnceAndSeenTheRetryRefused(saleId: string): Promise<void> {
    await this.cancellation.expectRetryRefusedAsAlreadyCancelled(saleId);
  }

  /** `amount` as the card step reads it: `8,50 €`. */
  readsTheAmountToTypeOnThePaymentTerminal(amount: string): Promise<void> {
    return this.payment.expectAmountToTypeOnTheTerminal(amount);
  }

  /** « Espèces » and « Carte », and no card step. */
  async isOfferedCashAndCard(): Promise<void> {
    await this.payment.expectPaymentsOffered();
  }

  /** « Espèces » only, no « Carte »: the stand has no payment terminal. */
  async isOfferedCashOnly(): Promise<void> {
    await this.payment.expectOnlyCashOffered();
  }

  /** Neither « Espèces » nor « Carte », once the order is priced. */
  async isOfferedNoPayment(): Promise<void> {
    await this.payment.expectNoPaymentOffered();
  }

  async noLongerReadsThatTheSaleIsRecorded(): Promise<void> {
    await this.payment.expectNoSaleRecordedNotice();
  }

  async readsThatTheSaleIsRecorded(): Promise<void> {
    await this.payment.expectSaleRecordedNotice();
  }

  async isToldTheSaleMayNotBeRecorded(): Promise<void> {
    await this.payment.expectSaleMaybeNotRecorded();
  }

  /** The API recorded the last payment of this phone as a sale of `totalCents`, paid by `paymentMethod`. */
  hasRecordedASale(sale: { totalCents: number; paymentMethod: 'CASH' | 'CARD' }): Promise<SaleAnswer> {
    return this.payment.expectSaleRecorded(sale);
  }

  hasRecordedNoSale(): void {
    this.payment.expectNoSaleSent();
  }

  /** The payment whose answer was lost and its retry recorded a single sale. */
  async hasRecordedOnlyOneSale(sale: { totalCents: number; paymentMethod: 'CASH' | 'CARD' }): Promise<void> {
    await this.payment.expectOnlyOneSaleRecordedAcrossTheRetry(sale);
  }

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

  /** « La caisse est fermée. », with neither the code to type, nor the menu, nor an order. */
  async readsThatTheCashRegisterIsClosed(): Promise<void> {
    await this.cashRegisterScreen.expectClosed();
  }

  /** Nothing of the menu or of the order: none of these names shows. */
  async readsNoneOf(names: string[]): Promise<void> {
    await this.cashRegisterScreen.expectNoneOf(names);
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
