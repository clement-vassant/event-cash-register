import { expect, type Locator, type Page } from '@playwright/test';

/** The « Consigne gobelet » line of the « Carte » section, on the event page, its switch and its form. */
export class CupDepositRow {
  constructor(private readonly page: Page) {}

  // The switch only moves once the API has stored the change: a click, not check(), which expects it to move at once.
  async startLending(): Promise<void> {
    await expect(this.lendingSwitch()).not.toBeChecked();
    await this.lendingSwitch().click();
  }

  async stopLending(): Promise<void> {
    await expect(this.lendingSwitch()).toBeChecked();
    await this.lendingSwitch().click();
  }

  /** Through « Modifier ». `amount` as the organizer types it, in euros: `1,00`, `2`, `0`. */
  async set(amount: string): Promise<void> {
    await this.editButton().click();
    await this.amountField().fill(amount);
    await this.form().getByRole('button', { name: 'Enregistrer', exact: true }).click();
  }

  async cancel(): Promise<void> {
    await this.form().getByRole('button', { name: 'Annuler', exact: true }).click();
  }

  /** `deposit` is what the line reads after « Consigne gobelet : », like `aucune` or `1,00 €`. */
  async expectDeposit(deposit: string): Promise<void> {
    await expect(this.line()).toHaveText(`Consigne gobelet : ${deposit}`);
  }

  /** The switch is off, and nothing offers to set an amount. */
  async expectLendingOff(): Promise<void> {
    await expect(this.lendingSwitch()).toBeEnabled();
    await expect(this.lendingSwitch()).not.toBeChecked();
    await expect(this.editButton()).toHaveCount(0);
  }

  /** The switch is on, and « Modifier » offers to set the amount. */
  async expectLendingOn(): Promise<void> {
    await expect(this.lendingSwitch()).toBeEnabled();
    await expect(this.lendingSwitch()).toBeChecked();
    await expect(this.editButton()).toBeVisible();
  }

  /** The line still reads, with neither its switch nor « Modifier ». */
  async expectNotEditable(): Promise<void> {
    await expect(this.line()).toBeVisible();
    await expect(this.lendingSwitch()).toHaveCount(0);
    await expect(this.editButton()).toHaveCount(0);
  }

  async expectSaved(): Promise<void> {
    await expect(this.region().getByRole('status')).toHaveText('Consigne gobelet enregistrée.');
    await expect(this.form()).toHaveCount(0);
  }

  /** The refusal is shown under the field and announced with it (aria-describedby); the form stays open. */
  async expectRefused(message: string): Promise<void> {
    const field = this.amountField();
    await expect(this.form().getByText(message, { exact: true })).toBeVisible();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveAccessibleDescription(new RegExp(escapeRegExp(message)));
  }

  private region(): Locator {
    return this.page.getByRole('region', { name: 'Carte', exact: true });
  }

  private line(): Locator {
    return this.region().getByText(/^Consigne gobelet : /);
  }

  private lendingSwitch(): Locator {
    return this.region().getByRole('switch', { name: 'Prêter des gobelets consignés', exact: true });
  }

  private editButton(): Locator {
    return this.region().getByRole('button', { name: 'Modifier la consigne gobelet', exact: true });
  }

  private form(): Locator {
    return this.region().getByRole('form', { name: 'Modifier la consigne gobelet', exact: true });
  }

  private amountField(): Locator {
    return this.form().getByLabel('Consigne gobelet (€)', { exact: true });
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
