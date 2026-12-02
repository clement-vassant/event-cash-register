import type { Page } from '@playwright/test';
import { OrganizerApi, type EventToPrepare, type MenuItemToAdd } from '../api/organizerApi';
import { organizerPassword } from '../environment';
import { EventScreen } from '../screens/EventScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MenuSection, type MenuItemField, type MenuItemForm } from '../screens/MenuSection';
import { NewEventScreen, type NewEventField, type NewEventForm } from '../screens/NewEventScreen';

/** The organizer: prepares events and composes their menu from the admin, on a laptop. */
export class Organizer {
  private readonly loginScreen: LoginScreen;
  private readonly newEventScreen: NewEventScreen;
  private readonly eventScreen: EventScreen;
  private readonly menuSection: MenuSection;
  private readonly api: OrganizerApi;

  constructor(page: Page) {
    this.loginScreen = new LoginScreen(page);
    this.newEventScreen = new NewEventScreen(page);
    this.eventScreen = new EventScreen(page);
    this.menuSection = new MenuSection(page);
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

  /** Arrangement only: the item is added through the API, once logged in. */
  async hasAddedAnItemToTheMenu(eventId: string, item: MenuItemToAdd): Promise<void> {
    await this.api.addAMenuItem(eventId, item);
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

  async reloadsTheEventPage(): Promise<void> {
    await this.eventScreen.reload();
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
