import type { Page } from '@playwright/test';
import { OrganizerApi, type EventToPrepare, type MenuItemToAdd } from '../api/organizerApi';
import { OrganizerSessionStorage } from '../browser/OrganizerSessionStorage';
import { organizerPassword } from '../environment';
import { AdminBanner } from '../screens/AdminBanner';
import { AppShellScreen } from '../screens/AppShellScreen';
import { CupDepositRow } from '../screens/CupDepositRow';
import { EventReportScreen, type ReportLine, type ReportTitle } from '../screens/EventReportScreen';
import { EventScreen } from '../screens/EventScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MyEventsScreen } from '../screens/MyEventsScreen';
import { MenuSection, type MenuItemField, type MenuItemForm } from '../screens/MenuSection';
import { PaymentTerminalRow } from '../screens/PaymentTerminalRow';
import { SalesSection, type ListedSale } from '../screens/SalesSection';
import { NewEventScreen, type NewEventField, type NewEventForm } from '../screens/NewEventScreen';
import { ShareCashRegisterPanel } from '../screens/ShareCashRegisterPanel';
import { StandClosing } from '../screens/StandClosing';
import { StandOpening } from '../screens/StandOpening';
import { StandSetupCopy, type StandSetupRecap } from '../screens/StandSetupCopy';
import { VolunteerCashRegisterScreen } from '../screens/VolunteerCashRegisterScreen';

/** The organizer: prepares events and composes their menu from the admin, on a laptop. */
export class Organizer {
  private readonly loginScreen: LoginScreen;
  private readonly myEventsScreen: MyEventsScreen;
  private readonly newEventScreen: NewEventScreen;
  private readonly eventScreen: EventScreen;
  private readonly menuSection: MenuSection;
  private readonly cupDepositRow: CupDepositRow;
  private readonly paymentTerminalRow: PaymentTerminalRow;
  private readonly standOpening: StandOpening;
  private readonly standClosing: StandClosing;
  private readonly standSetupCopy: StandSetupCopy;
  private readonly reportScreen: EventReportScreen;
  private readonly salesSection: SalesSection;
  private readonly sharePanel: ShareCashRegisterPanel;
  private readonly volunteerCashRegister: VolunteerCashRegisterScreen;
  private readonly adminBanner: AdminBanner;
  private readonly appShell: AppShellScreen;
  private readonly api: OrganizerApi;
  private readonly sessionStorage: OrganizerSessionStorage;

  constructor(page: Page) {
    this.loginScreen = new LoginScreen(page);
    this.myEventsScreen = new MyEventsScreen(page);
    this.newEventScreen = new NewEventScreen(page);
    this.eventScreen = new EventScreen(page);
    this.menuSection = new MenuSection(page);
    this.cupDepositRow = new CupDepositRow(page);
    this.paymentTerminalRow = new PaymentTerminalRow(page);
    this.standOpening = new StandOpening(page);
    this.standClosing = new StandClosing(page);
    this.standSetupCopy = new StandSetupCopy(page);
    this.reportScreen = new EventReportScreen(page);
    this.salesSection = new SalesSection(page);
    this.sharePanel = new ShareCashRegisterPanel(page);
    this.volunteerCashRegister = new VolunteerCashRegisterScreen(page);
    this.adminBanner = new AdminBanner(page);
    this.appShell = new AppShellScreen(page);
    this.api = new OrganizerApi(page);
    this.sessionStorage = new OrganizerSessionStorage(page);
  }

  // --- Given ---------------------------------------------------------------

  async logsInToTheAdmin(): Promise<void> {
    await this.loginScreen.logIn(organizerPassword);
    await this.myEventsScreen.expectDisplayed();
  }

  /** Arrangement only: the session is opened through the API, the login page is not under test. */
  async isLoggedIn(): Promise<void> {
    await this.api.logIn();
  }

  /**
   * Arrangement only: the event was prepared earlier, through the API, in a session this tab does not hold.
   * The tab stays logged out. Returns the event id.
   */
  async hasPreparedAnEventInAnEarlierSession(event: EventToPrepare): Promise<string> {
    await this.api.openSession();
    return this.api.prepareAnEvent(event);
  }

  /** Arrangement only: the token kept by the tab is refused by the back from now on (tampered signature). */
  async hasASessionTokenNoLongerAccepted(): Promise<void> {
    await this.sessionStorage.tamperWithTheToken();
  }

  /** Arrangement only: the event is prepared through the API, once logged in. Returns its id. */
  async hasPreparedAnEvent(event: EventToPrepare): Promise<string> {
    return this.api.prepareAnEvent(event);
  }

  /** Arrangement only: the item is added through the API, once logged in. */
  async hasAddedAnItemToTheMenu(eventId: string, item: MenuItemToAdd): Promise<void> {
    await this.api.addAMenuItem(eventId, item);
  }

  /**
   * Arrangement only: the stand lends cups at this cup deposit, through the API, once logged in.
   * A cup deposit is set only at a stand that lends cups, and a new event lends none: cup lending is started first.
   */
  async hasSetTheCupDeposit(eventId: string, cupDepositCents: number): Promise<void> {
    await this.api.startLendingCups(eventId);
    await this.api.setTheCupDeposit(eventId, cupDepositCents);
  }

  /** Arrangement only: the stand takes cash only, through the API, once logged in. A new event takes card payments. */
  async hasDeclaredThatTheStandHasNoPaymentTerminal(eventId: string): Promise<void> {
    await this.api.setThePaymentTerminal(eventId, 'NONE');
  }

  /** Arrangement only: the menu, cup deposit and payment terminal of the other event are copied through the API. */
  async hasCopiedTheStandSetup(eventId: string, copiedFromId: string): Promise<void> {
    await this.api.copyAStandSetup(eventId, copiedFromId);
  }

  /** Arrangement only: the stand is opened through the API, once logged in. */
  async hasOpenedTheStand(eventId: string): Promise<void> {
    await this.api.openTheStand(eventId);
  }

  /** Arrangement only: the stand is closed through the API, once logged in. */
  async hasClosedTheStand(eventId: string): Promise<void> {
    await this.api.closeTheStand(eventId);
  }

  /** Arrangement only: the address the organizer shares with the volunteers, read from the API. */
  async sharesTheCashRegisterLink(eventId: string): Promise<string> {
    return this.api.cashRegisterPathOf(eventId);
  }

  // --- When ----------------------------------------------------------------

  async opensTheApp(): Promise<void> {
    await this.appShell.open();
  }

  async switchesToDarkMode(): Promise<void> {
    await this.appShell.switchToDarkTheme();
  }

  async reloadsTheApp(): Promise<void> {
    await this.appShell.reload();
  }

  async logsInWith(password: string): Promise<void> {
    await this.loginScreen.logIn(password);
  }

  /** From the login page the app has sent them to, with the right password. */
  async logsInAgain(): Promise<void> {
    await this.loginScreen.submitPassword(organizerPassword);
  }

  async logsOut(): Promise<void> {
    await this.adminBanner.logOut();
  }

  async reloadsTheEventPage(): Promise<void> {
    await this.eventScreen.reload();
  }

  async opensMyEvents(): Promise<void> {
    await this.myEventsScreen.open();
  }

  /** From « Mes événements », through « Nouvel événement ». */
  async preparesAnEventFromMyEvents(form: NewEventForm): Promise<void> {
    await this.myEventsScreen.startANewEvent();
    await this.newEventScreen.expectDisplayed();
    await this.newEventScreen.fillIn(form);
    await this.newEventScreen.submit();
  }

  async opensTheEventFromMyEvents(name: string): Promise<void> {
    await this.myEventsScreen.openEvent(name);
  }

  async goesBackToMyEvents(): Promise<void> {
    await this.adminBanner.backToMyEvents();
  }

  async preparesAnEvent(form: NewEventForm): Promise<void> {
    await this.newEventScreen.open();
    await this.newEventScreen.fillIn(form);
    await this.newEventScreen.submit();
  }

  /** `query`, like `?from=menu`: an address the organizer bookmarked or followed from a link. */
  async opensTheEventPage(eventId: string, query = ''): Promise<void> {
    await this.eventScreen.open(eventId, query);
  }

  /** Waits until the menu confirms the item was added, before anything else is done on it. */
  async addsAnItemToTheMenu(item: MenuItemForm): Promise<void> {
    await this.menuSection.add(item);
    await this.menuSection.expectAnnouncement(`« ${item.name} » ajouté à la carte.`);
  }

  /** The API is expected to refuse it: the outcome is checked by the Then. */
  async triesToAddAnItemToTheMenu(item: MenuItemForm): Promise<void> {
    await this.menuSection.add(item);
  }

  async revisesAMenuItem(currentName: string, revised: MenuItemForm): Promise<void> {
    await this.menuSection.revise(currentName, revised);
    await this.menuSection.expectAnnouncement(`« ${revised.name} » corrigé.`);
  }

  async removesAMenuItem(name: string): Promise<void> {
    await this.menuSection.remove(name);
    await this.menuSection.expectAnnouncement(`« ${name} » retiré de la carte.`);
  }

  /** Switches « Prêter des gobelets consignés » on. Waits until the screen confirms it was saved. */
  async declaresThatTheStandLendsCups(): Promise<void> {
    await this.cupDepositRow.startLending();
    await this.cupDepositRow.expectSaved();
  }

  /** Switches « Prêter des gobelets consignés » off. Waits until the screen confirms it was saved. */
  async declaresThatTheStandLendsNoCups(): Promise<void> {
    await this.cupDepositRow.stopLending();
    await this.cupDepositRow.expectSaved();
  }

  /** Through « Modifier ». `amount` as typed, in euros. Waits until the screen confirms it was saved. */
  async setsTheCupDeposit(amount: string): Promise<void> {
    await this.cupDepositRow.set(amount);
    await this.cupDepositRow.expectSaved();
  }

  /** The API is expected to refuse it: the outcome is checked by the Then. */
  async triesToSetTheCupDeposit(amount: string): Promise<void> {
    await this.cupDepositRow.set(amount);
  }

  async cancelsTheCupDepositChange(): Promise<void> {
    await this.cupDepositRow.cancel();
  }

  /** Switches « Paiement par carte bancaire » off. Waits until the screen confirms it was saved. */
  async declaresThatTheStandHasNoPaymentTerminal(): Promise<void> {
    await this.paymentTerminalRow.refuse();
    await this.paymentTerminalRow.expectSaved();
  }

  /** Switches « Paiement par carte bancaire » on. Waits until the screen confirms it was saved. */
  async declaresThatTheStandHasAPaymentTerminal(): Promise<void> {
    await this.paymentTerminalRow.accept();
    await this.paymentTerminalRow.expectSaved();
  }

  /** « Choisir un événement »: the dialog lists the events of the association whose menu can be copied. */
  async choosesAStandSetupToCopy(): Promise<void> {
    await this.standSetupCopy.choose();
  }

  /** The event, in the list: its recap « Reprendre « … » ? » shows, nothing is copied yet. */
  async picksTheStandSetupOf(eventName: string): Promise<void> {
    await this.standSetupCopy.review(eventName);
  }

  /** « Reprendre », in the recap. Waits until the page says it was copied. */
  async confirmsCopyingTheStandSetupOf(eventName: string): Promise<void> {
    await this.standSetupCopy.confirm(eventName);
    await this.standSetupCopy.expectCopiedAnnouncement(eventName);
  }

  /** Through « Choisir un événement », the event, then « Reprendre ». Waits until the page says it was copied. */
  async copiesTheStandSetupOf(eventName: string): Promise<void> {
    await this.choosesAStandSetupToCopy();
    await this.picksTheStandSetupOf(eventName);
    await this.confirmsCopyingTheStandSetupOf(eventName);
  }

  /** « Ouvrir la buvette »: the confirmation shows, nothing is opened yet. */
  async asksToOpenTheStand(): Promise<void> {
    await this.standOpening.ask();
  }

  /** « Ouvrir », in the confirmation. Waits until the page says the stand is open. */
  async confirmsOpeningTheStand(): Promise<void> {
    await this.standOpening.confirm();
    await this.standOpening.expectOpenedAnnouncement();
  }

  /** Through « Ouvrir la buvette », then « Ouvrir ». Waits until the page says the stand is open. */
  async opensTheStand(): Promise<void> {
    await this.standOpening.open();
    await this.standOpening.expectOpenedAnnouncement();
  }

  /** Through « Ouvrir la buvette », then « Annuler ». */
  async cancelsOpeningTheStand(): Promise<void> {
    await this.standOpening.cancel();
  }

  /** « Clôturer la buvette »: the dialog « Clôturer la buvette ? » shows, nothing is closed yet. */
  async asksToCloseTheStand(): Promise<void> {
    await this.standClosing.ask();
  }

  /** « Clôturer la buvette », in the dialog. Waits until the page says the stand is closed. */
  async confirmsClosingTheStand(): Promise<void> {
    await this.standClosing.confirm();
    await this.standClosing.expectClosedAnnouncement();
  }

  /** « Garder la buvette ouverte », in the dialog. */
  async keepsTheStandOpen(): Promise<void> {
    await this.standClosing.keepOpen();
  }

  /** From the event page, through « Bilan provisoire » while the stand is open, « Bilan » once it is closed. */
  async opensTheReport(title: ReportTitle): Promise<void> {
    await this.reportScreen.openFromTheEventPage(title);
  }

  /** In « Ventes », under the report: opens the folded sale on its items and its cups. */
  async opensTheSale(sale: ListedSale): Promise<void> {
    await this.salesSection.open(sale);
  }

  /** « Annuler la vente » under the items of the opened sale: the organizer is asked, nothing is cancelled yet. */
  async startsCancellingTheSale(sale: ListedSale): Promise<void> {
    await this.salesSection.askToCancel(sale);
  }

  /** « Annuler la vente », in the dialog. */
  async confirmsTheCancellationOfTheSale(): Promise<void> {
    await this.salesSection.confirmCancellation();
  }

  /** « Voir le bilan », in the message of the sale just cancelled. */
  async goesBackUpToTheReport(sale: ListedSale): Promise<void> {
    await this.salesSection.showTheReport(sale);
  }

  /** The absolute link « Partager la caisse aux bénévoles » shows (what its QR code encodes), to hand to a volunteer. */
  async readsTheSharedCashRegisterLink(): Promise<string> {
    return this.sharePanel.linkAddress();
  }

  /** The link of the share panel, in the same tab. */
  async followsTheCashRegisterLink(): Promise<void> {
    await this.sharePanel.followTheLink();
  }

  // --- Then ----------------------------------------------------------------

  /** « Mes événements », in the admin, with « Se déconnecter ». */
  async seesMyEvents(): Promise<void> {
    await this.myEventsScreen.expectDisplayed();
    await this.adminBanner.expectDisplayed();
  }

  async isBackOnTheNewEventForm(): Promise<void> {
    await this.newEventScreen.expectDisplayed();
    await this.adminBanner.expectDisplayed();
  }

  /** `date` as the list reads it: `lundi 14 juin 2027`. */
  async seesInMyEvents(event: { name: string; date: string; status: string }): Promise<void> {
    await this.myEventsScreen.expectEvent(event);
  }

  /** Among the association's events, these are listed in this order. */
  async seesMyEventsInThisOrder(names: string[]): Promise<void> {
    await this.myEventsScreen.expectInThisOrder(names);
  }

  async seesTheLoginPage(): Promise<void> {
    await this.loginScreen.expectDisplayed();
  }

  async isToldThePasswordIsWrong(): Promise<void> {
    await this.loginScreen.expectWrongPassword();
  }

  async isToldTheSessionExpired(): Promise<void> {
    await this.loginScreen.expectSessionExpiredNotice();
  }

  async isNotToldTheSessionExpired(): Promise<void> {
    await this.loginScreen.expectNoSessionExpiredNotice();
  }

  async isBackOnTheEventPage(eventId: string, query: string, name: string): Promise<void> {
    await this.eventScreen.expectDisplayedAt(eventId, query, name);
    await this.adminBanner.expectDisplayed();
  }

  async seesTheEventPage(event: { name: string; status: string; date: string; cashFloat: string }): Promise<void> {
    await this.eventScreen.expectDisplayed(event.name);
    await this.eventScreen.expectStatus(event.status);
    await this.eventScreen.expectDetail('Date', event.date);
    await this.eventScreen.expectDetail('Fond de caisse', event.cashFloat);
  }

  async seesAnEmptyMenu(): Promise<void> {
    await this.eventScreen.expectEmptyMenu();
  }

  async seesTheMenuItem(item: MenuItemForm): Promise<void> {
    await this.menuSection.expectItem(item);
  }

  /** The menu holds exactly these items, in this order. */
  async seesTheMenu(names: string[]): Promise<void> {
    await this.menuSection.expectItems(names);
  }

  async noLongerSeesTheMenuItem(name: string): Promise<void> {
    await this.menuSection.expectNoItem(name);
  }

  async seesTheItemRefused(field: MenuItemField, message: string): Promise<void> {
    await this.menuSection.expectAddRefused(field, message);
  }

  /** `deposit` as the line reads it: `aucune` or `1,00 €`. */
  async seesTheCupDeposit(deposit: string): Promise<void> {
    await this.cupDepositRow.expectDeposit(deposit);
  }

  /** « Consigne gobelet : aucune », its switch off, and no « Modifier ». */
  async seesThatTheStandLendsNoCups(): Promise<void> {
    await this.cupDepositRow.expectDeposit('aucune');
    await this.cupDepositRow.expectLendingOff();
  }

  /** `deposit` as the line reads it, like `1,00 €`, its switch on, and « Modifier ». */
  async seesThatTheStandLendsCupsAt(deposit: string): Promise<void> {
    await this.cupDepositRow.expectDeposit(deposit);
    await this.cupDepositRow.expectLendingOn();
  }

  /** The line reads, with neither its switch nor « Modifier ». */
  async cannotChangeTheCupDeposit(): Promise<void> {
    await this.cupDepositRow.expectNotEditable();
  }

  async seesTheCupDepositConfirmed(): Promise<void> {
    await this.cupDepositRow.expectSaved();
  }

  async seesTheCupDepositRefused(message: string): Promise<void> {
    await this.cupDepositRow.expectRefused(message);
  }

  /** `acceptance` as the line reads it: `accepté` or `non accepté`. */
  async seesCardPayment(acceptance: 'accepté' | 'non accepté'): Promise<void> {
    await this.paymentTerminalRow.expectAcceptance(acceptance);
  }

  async canChangeCardPayment(): Promise<void> {
    await this.paymentTerminalRow.expectEditable();
  }

  async cannotChangeCardPayment(): Promise<void> {
    await this.paymentTerminalRow.expectNotEditable();
  }

  async seesCardPaymentConfirmed(): Promise<void> {
    await this.paymentTerminalRow.expectSaved();
  }

  /** « Reprendre la carte et les réglages d'un événement », with « Choisir un événement ». */
  async isOfferedToCopyAStandSetup(): Promise<void> {
    await this.standSetupCopy.expectOffered();
  }

  async isNotOfferedToCopyAStandSetup(): Promise<void> {
    await this.standSetupCopy.expectNotOffered();
  }

  /** In « Événements à reprendre »; `contents` as the entry reads it: `2 articles · consigne gobelet : 2,00 €`. */
  async isOfferedTheStandSetupOf(eventName: string, contents: string): Promise<void> {
    await this.standSetupCopy.expectEventOffered(eventName, contents);
  }

  async isNotOfferedTheStandSetupOf(eventName: string): Promise<void> {
    await this.standSetupCopy.expectEventNotOffered(eventName);
  }

  /** What « Reprendre « … » ? » says the event will take, before « Reprendre ». */
  async seesWhatTheEventWillTake(eventName: string, recap: StandSetupRecap): Promise<void> {
    await this.standSetupCopy.expectRecap(eventName, recap);
  }

  /** « Carte et réglages de « … » repris. » */
  async seesTheStandSetupCopiedFrom(eventName: string): Promise<void> {
    await this.standSetupCopy.expectCopiedAnnouncement(eventName);
  }

  /** What « Ouvrir la buvette ? » warns about, before « Ouvrir ». */
  async isWarnedBeforeOpeningTheStand(warning: string): Promise<void> {
    await this.standOpening.expectWarning(warning);
  }

  async seesTheVolunteerAccessCode(code: string): Promise<void> {
    await this.eventScreen.expectDetail("Code d'accès bénévoles", code);
  }

  async staysOnTheNewEventForm(): Promise<void> {
    await this.newEventScreen.expectDisplayed();
  }

  async seesTheFieldError(field: NewEventField, message: string): Promise<void> {
    await this.newEventScreen.expectError(field, message);
  }

  async seesNoErrorOn(field: NewEventField): Promise<void> {
    await this.newEventScreen.expectNoError(field);
  }

  async seesWhatTheyTyped(field: NewEventField, value: string): Promise<void> {
    await this.newEventScreen.expectValue(field, value);
  }

  async canOpenTheStand(): Promise<void> {
    await this.standOpening.expectOffered();
  }

  async cannotOpenTheStand(reason: string): Promise<void> {
    await this.standOpening.expectNotOffered(reason);
  }

  async seesTheStandOpened(): Promise<void> {
    await this.standOpening.expectOpenedAnnouncement();
  }

  /** `status` as the chip reads it: `En préparation`, `Ouverte`. */
  async seesTheEventStatus(status: string): Promise<void> {
    await this.eventScreen.expectStatus(status);
  }

  /** The menu says it no longer changes, and neither it nor the cup deposit offers any change, nor the opening. */
  async seesTheMenuFrozen(): Promise<void> {
    await this.menuSection.expectFrozen();
    await this.cupDepositRow.expectNotEditable();
    await this.standOpening.expectNotOfferedAnyMore();
  }

  /** « Partager la caisse aux bénévoles »: QR code, link to the volunteer cash register, access code. */
  async seesHowToShareTheCashRegister(eventId: string, accessCode: string): Promise<void> {
    await this.sharePanel.expectDisplayed(eventId, accessCode);
  }

  /** Where the shared link leads: the page volunteers will see, which asks for the volunteer access code. */
  async landsOnTheVolunteerCashRegister(): Promise<void> {
    await this.volunteerCashRegister.expectAskingForTheAccessCode();
  }

  async seesNoWayToShareTheCashRegister(): Promise<void> {
    await this.sharePanel.expectAbsent();
  }

  /** What « Clôturer la buvette ? » warns about, before « Clôturer la buvette ». */
  async isWarnedBeforeClosingTheStand(warning: string): Promise<void> {
    await this.standClosing.expectWarning(warning);
  }

  async canCloseTheStand(): Promise<void> {
    await this.standClosing.expectOffered();
  }

  async cannotCloseTheStand(): Promise<void> {
    await this.standClosing.expectNotOffered();
  }

  /** « Clôturée le 13/06/2027 à 23:10 », next to the status. */
  async seesWhenTheStandWasClosed(): Promise<void> {
    await this.standClosing.expectClosedAtATime();
  }

  /** On the event page: the button that leads to the report. */
  async isOfferedTheReport(title: ReportTitle): Promise<void> {
    await this.reportScreen.expectOfferedOnTheEventPage(title);
  }

  /** « Bilan provisoire », with « Actualiser », while the stand is open. */
  async seesTheProvisionalReportOf(eventName: string): Promise<void> {
    await this.reportScreen.expectDisplayed('Bilan provisoire', eventName);
    await this.reportScreen.expectRefreshable();
  }

  /** « Bilan », with no « Actualiser », once the stand is closed. */
  async seesTheFinalReportOf(eventName: string): Promise<void> {
    await this.reportScreen.expectDisplayed('Bilan', eventName);
    await this.reportScreen.expectNotRefreshable();
  }

  /** Amounts as the report reads them: `11,00 €`. */
  async readsWhatWasPaid(paid: { total: string; sales: string; inCash: string; byCard: string }): Promise<void> {
    await this.reportScreen.expectFigure('Total encaissé', paid.total);
    await this.reportScreen.expectLine(paid.sales);
    await this.reportScreen.expectFigure('Espèces', paid.inCash);
    await this.reportScreen.expectFigure('Carte', paid.byCard);
  }

  /** « Espèces attendues dans la caisse », and the cash float under it. */
  async readsTheExpectedCash(expected: string, cashFloat: string): Promise<void> {
    await this.reportScreen.expectFigure('Espèces attendues dans la caisse', expected);
    await this.reportScreen.expectLine(`Fond de caisse : ${cashFloat}`);
  }

  /** « Détail par article »: every item of the menu, in its order, then « Articles ». */
  async readsTheDetailByItem(lines: ReportLine[], itemsTotal: string): Promise<void> {
    await this.reportScreen.expectDetail(lines, itemsTotal);
  }

  /** « Gobelets prêtés » and « Consignes encaissées ». */
  async readsTheCups(cups: { lent: number; depositsPaid: string }): Promise<void> {
    await this.reportScreen.expectFigure('Gobelets prêtés', String(cups.lent));
    await this.reportScreen.expectFigure('Consignes encaissées', cups.depositsPaid);
  }

  /** Under « Gobelets »: the cups lent and returned, the cup deposits paid and refunded, the cups not returned. */
  async readsTheCupsLentAndReturned(cups: {
    lent: number;
    depositsPaid: string;
    returned: number;
    depositsRefunded: string;
    notReturned: number;
  }): Promise<void> {
    await this.reportScreen.expectCupFigures([
      ['Gobelets prêtés', String(cups.lent)],
      ['Consignes encaissées', cups.depositsPaid],
      ['Gobelets rendus', String(cups.returned)],
      ['Consignes rendues', cups.depositsRefunded],
      ['Gobelets non rendus', String(cups.notReturned)],
    ]);
  }

  /** `count` as the report reads it, `1 vente annulée : 3,00 €`, and that it counts in no total. */
  async readsTheCancelledSalesApart(count: string, countsInNoTotal: string): Promise<void> {
    await this.reportScreen.expectLine(count);
    await this.reportScreen.expectLine(countsInNoTotal);
  }

  /** In « Ventes », under the report: exactly these sales, the most recent first, each folded, under the day they were paid. */
  async readsTheSalesMostRecentFirst(sales: ListedSale[]): Promise<void> {
    await this.salesSection.expectSales(sales);
  }

  /** The opened sale holds exactly these lines: `2 × Lemonade 25 cl`, then `2 gobelets`. */
  async readsWhatTheSaleHolds(sale: ListedSale, lines: string[]): Promise<void> {
    await this.salesSection.expectOpenedOn(sale, lines);
  }

  /** « Annuler la vente de 4,00 € en espèces de 15:42 ? », with the focus on « Garder la vente ». */
  async isAskedWhetherToCancelTheSale(sale: ListedSale): Promise<void> {
    await this.salesSection.expectAskedToCancel(sale);
  }

  /** « Vente annulée : elle ne compte plus dans le bilan. » in the sale, which stays open and reads « Annulée à … ». */
  async readsTheSaleIsCancelled(sale: ListedSale): Promise<void> {
    await this.salesSection.expectCancelled(sale);
  }

  /** The title of the report, « Bilan provisoire » or « Bilan », holds the focus. */
  async isBackAtTheTopOfTheReport(title: ReportTitle): Promise<void> {
    await this.reportScreen.expectTitleFocused(title);
  }

  async seesTheLightTheme(): Promise<void> {
    await this.appShell.expectLightTheme();
  }

  async seesTheDarkTheme(): Promise<void> {
    await this.appShell.expectDarkTheme();
  }
}
