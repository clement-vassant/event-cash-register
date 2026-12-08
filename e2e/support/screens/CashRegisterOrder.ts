import { expect, type Locator, type Page } from '@playwright/test';

export type OrderLine = { name: string; quantity: number };

/**
 * The order in progress on the volunteer cash register, once the stand is open: « − », the quantity and « + » on
 * each item of « Carte », the same for « Gobelets » when the stand lends cups, and the « Commande » bar at the
 * bottom with « Total : … » and « Vider la commande ».
 */
export class CashRegisterOrder {
  constructor(private readonly page: Page) {}

  async add(itemName: string): Promise<void> {
    await this.menu().getByRole('button', { name: `Ajouter ${itemName}`, exact: true }).click();
  }

  async takeOneOff(itemName: string): Promise<void> {
    await this.menu().getByRole('button', { name: `Retirer ${itemName}`, exact: true }).click();
  }

  /** Taps « + » or « − » on « Gobelets » until it reads `cups`: no figure is ever typed. */
  async setCups(cups: number): Promise<void> {
    const count = this.countIn(this.cupsGroup());
    await expect(count).toHaveText(/^\d+$/);
    let current = Number(await count.textContent());
    while (current !== cups) {
      const tap = current < cups ? 'Ajouter un gobelet' : 'Retirer un gobelet';
      await this.cupsGroup().getByRole('button', { name: tap, exact: true }).click();
      current += current < cups ? 1 : -1;
      await expect(count).toHaveText(String(current));
    }
  }

  async askToClear(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Vider la commande', exact: true }).click();
    await expect(this.orderBar().getByText('Vider la commande ?', { exact: true })).toBeVisible();
  }

  async confirmClear(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Vider', exact: true }).click();
  }

  async cancelClear(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Annuler', exact: true }).click();
  }

  /** « Total : 8,50 € », once the API has priced the last change (no longer « Calcul… »). */
  async expectTotal(total: string): Promise<void> {
    // « Vente enregistrée » is a status of the order bar too.
    const status = this.orderBar().getByRole('status').filter({ hasText: /^Total : / });
    await expect(status).toHaveText(`Total : ${total}`);
    await expect(status).toHaveAttribute('aria-busy', 'false');
  }

  /**
   * The item reads `quantity`, and, when given, the amount the API priced for its line. The price of the item is
   * also on its row, before the amount: with one item both read the same, so the amount is the last of them.
   */
  async expectLine(line: OrderLine & { amount?: string }): Promise<void> {
    const row = this.itemRow(line.name);
    await expect(this.countIn(row)).toHaveText(String(line.quantity));
    if (line.amount !== undefined) {
      await expect(row.getByText(line.amount, { exact: true }).last()).toBeVisible();
    }
  }

  /** Exactly these items are in the order: « Retirer … » only shows on an item counted at least once. */
  async expectOnlyLines(lines: OrderLine[]): Promise<void> {
    await expect(this.menu().getByRole('button', { name: /^Retirer / })).toHaveCount(lines.length);
    for (const line of lines) await this.expectLine(line);
  }

  async expectCups(cups: number): Promise<void> {
    await expect(this.countIn(this.cupsGroup())).toHaveText(String(cups));
  }

  /** `deposit` as the cash register reads it: `1,00 €`. */
  async expectCupDeposit(deposit: string): Promise<void> {
    await expect(this.page.getByText(`Consigne gobelet : ${deposit}`, { exact: true })).toBeVisible();
  }

  /** Neither « Gobelets » nor « Consigne gobelet » anywhere on the cash register. */
  async expectNoCups(): Promise<void> {
    await expect(this.cupsGroup()).toHaveCount(0);
    await expect(this.page.getByText(/Gobelets|Consigne gobelet/)).toHaveCount(0);
  }

  async expectEmpty(): Promise<void> {
    await expect(this.orderBar().getByText('Commande vide', { exact: true })).toBeVisible();
    await expect(this.menu().getByRole('button', { name: /^Retirer / })).toHaveCount(0);
  }

  /** The confirmation is gone and « Vider la commande » is offered again. */
  async expectNotClearing(): Promise<void> {
    await expect(this.orderBar().getByText('Vider la commande ?', { exact: true })).toHaveCount(0);
    await expect(this.orderBar().getByRole('button', { name: 'Vider la commande', exact: true })).toBeVisible();
  }

  private menu(): Locator {
    return this.page.getByRole('list', { name: 'Carte', exact: true });
  }

  private itemRow(itemName: string): Locator {
    return this.menu()
      .getByRole('listitem')
      .filter({ has: this.page.getByText(itemName, { exact: true }) });
  }

  private cupsGroup(): Locator {
    return this.page.getByRole('group', { name: 'Gobelets', exact: true });
  }

  private orderBar(): Locator {
    return this.page.getByRole('region', { name: 'Commande', exact: true });
  }

  /** The count between « − » and « + »: the only text of the row made of digits alone. */
  private countIn(row: Locator): Locator {
    return row.getByText(/^\d+$/);
  }
}
