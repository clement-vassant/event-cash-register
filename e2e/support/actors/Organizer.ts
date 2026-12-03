import type { Page } from '@playwright/test';
import { OrganizerApi, type EventToPrepare } from '../api/organizerApi';
import { OrganizerSessionStorage } from '../browser/OrganizerSessionStorage';
import { organizerPassword } from '../environment';
import { AdminBanner } from '../screens/AdminBanner';
import { AppShellScreen } from '../screens/AppShellScreen';
import { EventScreen } from '../screens/EventScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NewEventScreen, type NewEventField, type NewEventForm } from '../screens/NewEventScreen';

/** The organizer: prepares events from the admin, on a laptop. */
export class Organizer {
  private readonly loginScreen: LoginScreen;
  private readonly newEventScreen: NewEventScreen;
  private readonly eventScreen: EventScreen;
  private readonly adminBanner: AdminBanner;
  private readonly appShell: AppShellScreen;
  private readonly api: OrganizerApi;
  private readonly sessionStorage: OrganizerSessionStorage;

  constructor(page: Page) {
    this.loginScreen = new LoginScreen(page);
    this.newEventScreen = new NewEventScreen(page);
    this.eventScreen = new EventScreen(page);
    this.adminBanner = new AdminBanner(page);
    this.appShell = new AppShellScreen(page);
    this.api = new OrganizerApi(page);
    this.sessionStorage = new OrganizerSessionStorage(page);
  }

  // --- Given ---------------------------------------------------------------

  async logsInToTheAdmin(): Promise<void> {
    await this.loginScreen.logIn(organizerPassword);
    await this.newEventScreen.expectDisplayed();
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

  async preparesAnEvent(form: NewEventForm): Promise<void> {
    await this.newEventScreen.open();
    await this.newEventScreen.fillIn(form);
    await this.newEventScreen.submit();
  }

  /** `query`, like `?from=menu`: an address the organizer bookmarked or followed from a link. */
  async opensTheEventPage(eventId: string, query = ''): Promise<void> {
    await this.eventScreen.open(eventId, query);
  }

  // --- Then ----------------------------------------------------------------

  async seesTheAdmin(): Promise<void> {
    await this.newEventScreen.expectDisplayed();
    await this.adminBanner.expectDisplayed();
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

  async seesTheLightTheme(): Promise<void> {
    await this.appShell.expectLightTheme();
  }

  async seesTheDarkTheme(): Promise<void> {
    await this.appShell.expectDarkTheme();
  }
}
