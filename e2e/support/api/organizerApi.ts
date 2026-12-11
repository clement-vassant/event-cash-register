import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { organizerPassword } from '../environment';

export type EventToPrepare = {
  name: string;
  date: string;
  cashFloatCents: number;
  volunteerAccessCode: string;
};

export type MenuItemToAdd = {
  name: string;
  category: 'DRINK' | 'FOOD';
  priceCents: number;
};

type OrganizerSession = { token: string; expiresAt: string };

/**
 * Arranges data through the public HTTP API, for the tests whose subject is not the form itself.
 * It goes through the frontend origin (`/api`, proxied to the backend). The session token it gets is
 * sent as a bearer token, and handed to the page the way the login page keeps it (sessionStorage).
 */
export class OrganizerApi {
  private session: OrganizerSession | undefined;

  constructor(private readonly page: Page) {}

  private get request(): APIRequestContext {
    return this.page.context().request;
  }

  /** Opens a session for the API calls only: the page stays logged out. */
  async openSession(): Promise<OrganizerSession> {
    const response = await this.request.post('/api/organizer/session', { data: { password: organizerPassword } });
    expect(response.status(), 'organizer login through the API').toBe(200);
    const session = (await response.json()) as OrganizerSession;
    this.session = session;
    return session;
  }

  async logIn(): Promise<void> {
    const session = await this.openSession();
    // sessionStorage belongs to the origin of the open page: any page of the app gives access to it.
    await this.page.goto('/admin/login');
    await this.page.evaluate(
      (stored) => sessionStorage.setItem('organizerSession', stored),
      JSON.stringify({ token: session.token }),
    );
  }

  /** Returns the id of the prepared event. */
  async prepareAnEvent(event: EventToPrepare): Promise<string> {
    const response = await this.request.post('/api/events', {
      data: event,
      headers: this.authorization(),
    });
    expect(response.status(), 'event preparation through the API').toBe(201);
    const body = (await response.json()) as { id: string };
    return body.id;
  }

  /** Returns the id of the added item. */
  async addAMenuItem(eventId: string, item: MenuItemToAdd): Promise<string> {
    const response = await this.request.post(`/api/events/${encodeURIComponent(eventId)}/menu/items`, {
      data: item,
      headers: this.authorization(),
    });
    expect(response.status(), 'menu item added through the API').toBe(201);
    const body = (await response.json()) as { id: string };
    return body.id;
  }

  /** A stand that starts lending cups starts at the starting cup deposit, 1,00 €. */
  async startLendingCups(eventId: string): Promise<void> {
    const response = await this.request.put(`/api/events/${encodeURIComponent(eventId)}/cup-lending`, {
      headers: this.authorization(),
    });
    expect(response.status(), 'cup lending started through the API').toBe(204);
  }

  /** The stand of the event must lend cups: `startLendingCups` first on a new event. */
  async setTheCupDeposit(eventId: string, cupDepositCents: number): Promise<void> {
    const response = await this.request.put(`/api/events/${encodeURIComponent(eventId)}/cup-deposit`, {
      data: { cupDepositCents },
      headers: this.authorization(),
    });
    expect(response.status(), 'cup deposit set through the API').toBe(204);
  }

  /** A new event's stand has a payment terminal (`AVAILABLE`); `NONE`: it takes cash only. */
  async setThePaymentTerminal(eventId: string, paymentTerminal: 'AVAILABLE' | 'NONE'): Promise<void> {
    const response = await this.request.put(`/api/events/${encodeURIComponent(eventId)}/payment-terminal`, {
      data: { paymentTerminal },
      headers: this.authorization(),
    });
    expect(response.status(), 'payment terminal set through the API').toBe(204);
  }

  /** The menu of the event must be empty, and the one of the event copied from hold at least one item. */
  async copyAStandSetup(eventId: string, copiedFromId: string): Promise<void> {
    const response = await this.request.post(
      `/api/events/${encodeURIComponent(eventId)}/stand-setup/copied-from/${encodeURIComponent(copiedFromId)}`,
      { headers: this.authorization() },
    );
    expect(response.status(), 'stand setup copied through the API').toBe(204);
  }

  /** Opens the stand of the event: its menu must hold at least one item. */
  async openTheStand(eventId: string): Promise<void> {
    const response = await this.request.post(`/api/events/${encodeURIComponent(eventId)}/opening`, {
      headers: this.authorization(),
    });
    expect(response.status(), 'stand opened through the API').toBe(204);
  }

  /** Closes the stand of the event, for good: it must be open. */
  async closeTheStand(eventId: string): Promise<void> {
    const response = await this.request.post(`/api/events/${encodeURIComponent(eventId)}/closing`, {
      headers: this.authorization(),
    });
    expect(response.status(), 'stand closed through the API').toBe(204);
  }

  /** The path of the volunteer cash register, as the API gives it for an open event (`/caisse/{eventId}`). */
  async cashRegisterPathOf(eventId: string): Promise<string> {
    const response = await this.request.get(`/api/events/${encodeURIComponent(eventId)}`, {
      headers: this.authorization(),
    });
    expect(response.status(), 'event read through the API').toBe(200);
    const body = (await response.json()) as { cashRegisterPath?: string };
    expect(body.cashRegisterPath, 'the cash register path of an open event').toBeDefined();
    return body.cashRegisterPath ?? '';
  }

  private authorization(): Record<string, string> {
    return this.session === undefined ? {} : { Authorization: `Bearer ${this.session.token}` };
  }
}
