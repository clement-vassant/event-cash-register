import { expect, type APIRequestContext, type BrowserContext } from '@playwright/test';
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
  servedInCup: boolean;
};

/**
 * Arranges data through the public HTTP API, for the tests whose subject is not the form itself.
 * It goes through the frontend origin (`/api`, proxied to the backend) with the browser context's own
 * request client, so the session and XSRF cookies it gets are the ones the page then uses.
 */
export class OrganizerApi {
  constructor(private readonly context: BrowserContext) {}

  private get request(): APIRequestContext {
    return this.context.request;
  }

  async logIn(): Promise<void> {
    // Any answer of the backend sets the XSRF-TOKEN cookie that Spring's SPA CSRF protection expects back.
    await this.request.get('/api/organizer/session');
    const response = await this.request.post('/api/organizer/session', {
      data: { password: organizerPassword },
      headers: await this.xsrfHeader(),
    });
    expect(response.status(), 'organizer login through the API').toBe(204);
  }

  /** Returns the id of the prepared event. */
  async prepareAnEvent(event: EventToPrepare): Promise<string> {
    const response = await this.request.post('/api/events', {
      data: event,
      headers: await this.xsrfHeader(),
    });
    expect(response.status(), 'event preparation through the API').toBe(201);
    const body = (await response.json()) as { id: string };
    return body.id;
  }

  /** Returns the id of the added item. */
  async addAMenuItem(eventId: string, item: MenuItemToAdd): Promise<string> {
    const response = await this.request.post(`/api/events/${encodeURIComponent(eventId)}/menu/items`, {
      data: item,
      headers: await this.xsrfHeader(),
    });
    expect(response.status(), 'menu item added through the API').toBe(201);
    const body = (await response.json()) as { id: string };
    return body.id;
  }

  private async xsrfHeader(): Promise<Record<string, string>> {
    const token = (await this.context.cookies()).find((cookie) => cookie.name === 'XSRF-TOKEN')?.value;
    return token === undefined ? {} : { 'X-XSRF-TOKEN': decodeURIComponent(token) };
  }
}
