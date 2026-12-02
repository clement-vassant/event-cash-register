import type { Page } from '@playwright/test';
import { OrganizerApi, type EventToPrepare } from '../api/organizerApi';
import { organizerPassword } from '../environment';
import { EventScreen } from '../screens/EventScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NewEventScreen, type NewEventField, type NewEventForm } from '../screens/NewEventScreen';

/** The organizer: prepares events from the admin, on a laptop. */
export class Organizer {
  private readonly loginScreen: LoginScreen;
  private readonly newEventScreen: NewEventScreen;
  private readonly eventScreen: EventScreen;
  private readonly api: OrganizerApi;

  constructor(page: Page) {
    this.loginScreen = new LoginScreen(page);
    this.newEventScreen = new NewEventScreen(page);
    this.eventScreen = new EventScreen(page);
    this.api = new OrganizerApi(page.context());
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

  /** Arrangement only: the event is prepared through the API, once logged in. Returns its id. */
  async hasPreparedAnEvent(event: EventToPrepare): Promise<string> {
    return this.api.prepareAnEvent(event);
  }

  // --- When ----------------------------------------------------------------

  async preparesAnEvent(form: NewEventForm): Promise<void> {
    await this.newEventScreen.open();
    await this.newEventScreen.fillIn(form);
    await this.newEventScreen.submit();
  }

  async opensTheEventPage(eventId: string): Promise<void> {
    await this.eventScreen.open(eventId);
  }

  // --- Then ----------------------------------------------------------------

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
}
