import { expect, type Locator, type Page } from '@playwright/test';

/** The « Paiement par carte bancaire » line of the event page (`/admin/events/{id}`), and its switch. */
export class PaymentTerminalRow {
  constructor(private readonly page: Page) {}

  // The switch only moves once the API has stored the change: a click, not check(), which expects it to move at once.
  async accept(): Promise<void> {
    await expect(this.acceptanceSwitch()).not.toBeChecked();
    await this.acceptanceSwitch().click();
  }

  async refuse(): Promise<void> {
    await expect(this.acceptanceSwitch()).toBeChecked();
    await this.acceptanceSwitch().click();
  }

  /** `acceptance` is what the line reads after « Paiement par carte bancaire : », `accepté` or `non accepté`. */
  async expectAcceptance(acceptance: string): Promise<void> {
    await expect(this.line()).toHaveText(`Paiement par carte bancaire : ${acceptance}`);
  }

  async expectEditable(): Promise<void> {
    await expect(this.acceptanceSwitch()).toBeEnabled();
  }

  async expectNotEditable(): Promise<void> {
    await expect(this.line()).toBeVisible();
    await expect(this.acceptanceSwitch()).toHaveCount(0);
  }

  async expectSaved(): Promise<void> {
    await expect(this.page.getByRole('status').filter({ hasText: /^Paiement par carte bancaire enregistré\.$/ })).toBeVisible();
  }

  // The line sits in no named region of the page: it is found by its own sentence.
  private line(): Locator {
    return this.page.getByText(/^Paiement par carte bancaire : /);
  }

  private acceptanceSwitch(): Locator {
    return this.page.getByRole('switch', { name: 'Accepter le paiement par carte bancaire', exact: true });
  }
}
