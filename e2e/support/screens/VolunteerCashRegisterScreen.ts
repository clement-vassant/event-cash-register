import { expect, type Locator, type Page } from '@playwright/test';

export type CashRegisterMenuItem = { name: string; price: string };

/**
 * `/caisse/{eventId}`: the volunteer cash register, reached by the QR code of an open event. It asks for the
 * volunteer access code, then shows the name of the event and its menu.
 */
export class VolunteerCashRegisterScreen {
  constructor(private readonly page: Page) {}

  async open(path: string): Promise<void> {
    await this.page.goto(path);
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async enter(accessCode: string): Promise<void> {
    await this.accessCodeField().fill(accessCode);
    await this.page.getByRole('button', { name: 'Entrer', exact: true }).click();
  }

  /** « Caisse bénévoles » and the code field, nothing of the event yet. */
  async expectAskingForTheAccessCode(): Promise<void> {
    await expect(this.page).toHaveURL(/\/caisse\/[0-9a-f-]{36}$/);
    await expect(this.page.getByRole('heading', { level: 1, name: 'Caisse bénévoles', exact: true })).toBeVisible();
    await expect(this.accessCodeField()).toBeVisible();
    await expect(this.page.getByRole('button', { name: 'Entrer', exact: true })).toBeVisible();
  }

  /** « Code incorrect. » under the field, which is emptied for the next try. */
  async expectWrongCode(): Promise<void> {
    await expect(this.accessCodeField()).toHaveAccessibleDescription('Code incorrect.');
    await expect(this.accessCodeField()).toHaveValue('');
  }

  async expectRefused(message: string): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: message })).toHaveText(message);
  }

  /** « La caisse est fermée. » under « Caisse bénévoles »: neither the code, nor the menu, nor an order. */
  async expectClosed(): Promise<void> {
    await expect(this.page.getByRole('heading', { level: 1, name: 'Caisse bénévoles', exact: true })).toBeVisible();
    await expect(this.page.getByRole('status').filter({ hasText: /^La caisse est fermée\.$/ })).toBeVisible();
    await expect(this.accessCodeField()).toHaveCount(0);
    await expect(this.page.getByRole('list', { name: 'Carte', exact: true })).toHaveCount(0);
  }

  /** None of these names shows anywhere on the screen. */
  async expectNoneOf(names: string[]): Promise<void> {
    for (const name of names) await expect(this.page.getByText(name)).toHaveCount(0);
  }

  /** The name of the event as the title, and the code is no longer asked. */
  async expectEntered(eventName: string): Promise<void> {
    await expect(this.page.getByRole('heading', { level: 1, name: eventName, exact: true })).toBeVisible();
    await expect(this.accessCodeField()).toHaveCount(0);
  }

  /** The menu holds exactly these items, in this order, each with its price. */
  async expectMenu(items: CashRegisterMenuItem[]): Promise<void> {
    const rows = this.page.getByRole('list', { name: 'Carte', exact: true }).getByRole('listitem');
    await expect(rows).toHaveCount(items.length);
    for (const [index, item] of items.entries()) {
      const row = rows.nth(index);
      await expect(row.getByText(item.name, { exact: true })).toBeVisible();
      await expect(row.getByText(item.price, { exact: true })).toBeVisible();
    }
  }

  private accessCodeField(): Locator {
    return this.page.getByRole('textbox', { name: "Code d'accès", exact: true });
  }
}
