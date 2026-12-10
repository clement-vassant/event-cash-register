import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export type SaleToRecord = {
  /** Quantity of each item, by its name on the menu. */
  items: Record<string, number>;
  cups: number;
  paymentMethod: 'CASH' | 'CARD';
  /** Cancelled once recorded, as the volunteer does with « Annuler la vente ». */
  cancelled?: boolean;
};

type CashRegister = { menu: { id: string; name: string }[] };

/**
 * Arranges sales and cup returns through the public HTTP API, as the volunteers' phones would have recorded them at
 * the counter.
 * It goes through the frontend origin (`/api`, proxied to the backend), with a volunteer session of its own.
 */
export class VolunteerApi {
  // The phone is known by this id to the limit of wrong access codes.
  private readonly deviceId = randomUUID();

  constructor(private readonly page: Page) {}

  private get request(): APIRequestContext {
    return this.page.context().request;
  }

  /** Returns the id of each sale, in the order given. */
  async recordSales(eventId: string, accessCode: string, sales: SaleToRecord[]): Promise<string[]> {
    const token = await this.enterTheCashRegister(eventId, accessCode);
    const menu = await this.menuOf(eventId, token);
    const ids: string[] = [];
    for (const sale of sales) {
      const id = await this.pay(eventId, token, menu, sale);
      if (sale.cancelled) await this.cancel(eventId, token, id);
      ids.push(id);
    }
    return ids;
  }

  /** Refunds `cups` returned cups at the cup deposit of the stand, as « Rembourser la consigne » does. */
  async returnCups(eventId: string, accessCode: string, cups: number): Promise<void> {
    const token = await this.enterTheCashRegister(eventId, accessCode);
    const response = await this.request.post(`${cashRegisterPath(eventId)}/cup-returns`, {
      data: { cupReturnId: randomUUID(), cups },
      headers: bearer(token),
    });
    expect(response.status(), 'cups returned through the API').toBe(201);
  }

  private async enterTheCashRegister(eventId: string, accessCode: string): Promise<string> {
    const response = await this.request.post(`${cashRegisterPath(eventId)}/session`, {
      data: { accessCode },
      headers: { 'X-Device-Id': this.deviceId },
    });
    expect(response.status(), 'cash register entered through the API').toBe(200);
    const body = (await response.json()) as { token: string };
    return body.token;
  }

  private async menuOf(eventId: string, token: string): Promise<Map<string, string>> {
    const response = await this.request.get(cashRegisterPath(eventId), { headers: bearer(token) });
    expect(response.status(), 'cash register read through the API').toBe(200);
    const body = (await response.json()) as CashRegister;
    return new Map(body.menu.map((item) => [item.name, item.id]));
  }

  private async pay(eventId: string, token: string, menu: Map<string, string>, sale: SaleToRecord): Promise<string> {
    const quantities = Object.fromEntries(
      Object.entries(sale.items).map(([name, quantity]) => {
        const id = menu.get(name);
        expect(id, `« ${name} » on the menu`).toBeDefined();
        return [id ?? '', quantity];
      }),
    );
    const paymentPath = sale.paymentMethod === 'CASH' ? 'cash' : 'card';
    const response = await this.request.post(`${cashRegisterPath(eventId)}/sales/${paymentPath}`, {
      data: { saleId: randomUUID(), quantities, cups: sale.cups },
      headers: bearer(token),
    });
    expect(response.status(), 'order paid through the API').toBe(201);
    const body = (await response.json()) as { id: string };
    return body.id;
  }

  private async cancel(eventId: string, token: string, saleId: string): Promise<void> {
    const response = await this.request.put(
      `${cashRegisterPath(eventId)}/sales/${encodeURIComponent(saleId)}/cancellation`,
      { headers: bearer(token) },
    );
    expect(response.status(), 'sale cancelled through the API').toBe(200);
  }
}

function cashRegisterPath(eventId: string): string {
  return `/api/cash-registers/${encodeURIComponent(eventId)}`;
}

function bearer(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
