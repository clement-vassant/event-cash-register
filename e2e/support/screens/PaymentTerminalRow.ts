import { expect, type Locator, type Page } from '@playwright/test';

/** As the form reads them: « Accepté », « Non accepté ». */
export type CardPaymentChoice = 'Accepté' | 'Non accepté';

/** The « Paiement par carte bancaire » line of the event page (`/admin/events/{id}`), and its form. */
export class PaymentTerminalRow {
  constructor(private readonly page: Page) {}

  async startChanging(): Promise<void> {
    await this.editButton().click();
  }

  async choose(choice: CardPaymentChoice): Promise<void> {
    await this.choices().getByRole('radio', { name: choice, exact: true }).check();
  }

  async save(): Promise<void> {
    await this.form().getByRole('button', { name: 'Enregistrer', exact: true }).click();
  }

  async cancel(): Promise<void> {
    await this.form().getByRole('button', { name: 'Annuler', exact: true }).click();
  }

  /** `acceptance` is what the line reads after « Paiement par carte bancaire : », `accepté` or `non accepté`. */
  async expectAcceptance(acceptance: string): Promise<void> {
    await expect(this.line()).toHaveText(`Paiement par carte bancaire : ${acceptance}`);
  }

  async expectEditable(): Promise<void> {
    await expect(this.editButton()).toBeVisible();
  }

  async expectNotEditable(): Promise<void> {
    await expect(this.line()).toBeVisible();
    await expect(this.editButton()).toHaveCount(0);
  }

  async expectSaved(): Promise<void> {
    await expect(this.page.getByRole('status').filter({ hasText: /^Paiement par carte bancaire enregistré\.$/ })).toBeVisible();
    await expect(this.form()).toHaveCount(0);
  }

  // The line sits in no named region of the page: it is found by its own sentence.
  private line(): Locator {
    return this.page.getByText(/^Paiement par carte bancaire : /);
  }

  private editButton(): Locator {
    return this.page.getByRole('button', { name: 'Modifier le paiement par carte bancaire', exact: true });
  }

  private form(): Locator {
    return this.page.getByRole('form', { name: 'Modifier le paiement par carte bancaire', exact: true });
  }

  private choices(): Locator {
    return this.form().getByRole('radiogroup', { name: 'Paiement par carte bancaire', exact: true });
  }
}
