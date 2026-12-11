import { expect, type Locator, type Page } from '@playwright/test';

export type ListedPaymentMethod = 'Espèces' | 'Carte';

/**
 * A sale as its folded line reads, but for its time: the server stamps it when it is paid, so a test cannot know it.
 * `total` as the line reads it: `8,50 €`.
 */
export type ListedSale = { paymentMethod: ListedPaymentMethod; total: string; cancelled?: boolean };

const TIME = String.raw`\d{2}:\d{2}`;

const PAID: Record<ListedPaymentMethod, string> = { Espèces: 'en espèces', Carte: 'par carte' };

const SALE_CANCELLED = 'Vente annulée : elle ne compte plus dans le bilan.';
const DAY = /^(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) \d{1,2} \S+ \d{4}$/;

/**
 * The « Ventes » section, at the bottom of the report of an event (`/admin/events/{id}/report`): the sales grouped by
 * day, each folded on a button that opens it on its items and its cups. Under the items of a paid sale, « Annuler la
 * vente » asks « Annuler la vente de 4,00 € en espèces de 15:42 ? » in a dialog; once cancelled, the sale stays open
 * in its place and reads « Vente annulée : elle ne compte plus dans le bilan. », with « Voir le bilan ».
 */
export class SalesSection {
  constructor(private readonly page: Page) {}

  /** Exactly these sales, in this order, each still folded, under a day. */
  async expectSales(sales: ListedSale[]): Promise<void> {
    await expect(this.region().getByRole('heading', { level: 3 }).first()).toHaveText(DAY);
    await expect(this.saleButtons()).toHaveText(sales.map(summary));
    for (const sale of sales) await expect(this.saleButton(sale)).toHaveAttribute('aria-expanded', 'false');
  }

  async open(sale: ListedSale): Promise<void> {
    await this.saleButton(sale).click();
  }

  /** The opened sale holds exactly these lines, in this order: `2 × Lemonade 25 cl`, then `2 gobelets`. */
  async expectOpenedOn(sale: ListedSale, lines: string[]): Promise<void> {
    await expect(this.saleButton(sale)).toHaveAttribute('aria-expanded', 'true');
    await expect(this.opened(sale).getByRole('listitem')).toHaveText(lines);
  }

  /** « Annuler la vente » under the items of the opened sale: the question shows, nothing is cancelled yet. */
  async askToCancel(sale: ListedSale): Promise<void> {
    await this.opened(sale).getByRole('button', { name: 'Annuler la vente', exact: true }).click();
  }

  /** The dialog is named by its question, the time of the sale in it, which the server stamped: any time matches. */
  async expectAskedToCancel(sale: ListedSale): Promise<void> {
    const paid = `${spaced(sale.total)}\\s+${spaced(PAID[sale.paymentMethod])}`;
    const question = new RegExp(`^${spaced('Annuler la vente de')}\\s+${paid}\\s+de\\s+${TIME}\\s+\\?$`);
    const asked = this.page.getByRole('dialog', { name: question });
    await expect(asked).toBeVisible();
    await expect(asked.getByRole('button', { name: 'Annuler la vente', exact: true })).toBeEnabled();
    await expect(asked.getByRole('button', { name: 'Garder la vente', exact: true })).toBeFocused();
  }

  /** « Annuler la vente » in the dialog. */
  async confirmCancellation(): Promise<void> {
    await this.page.getByRole('dialog').getByRole('button', { name: 'Annuler la vente', exact: true }).click();
  }

  /**
   * The dialog is gone; the sale, read again, keeps its place, open, reads « Annulée à … » and offers nothing more; the
   * message is a status inside it.
   */
  async expectCancelled(sale: ListedSale): Promise<void> {
    const cancelled = { ...sale, cancelled: true };
    await expect(this.page.getByRole('dialog')).toHaveCount(0);
    await expect(this.saleButton(cancelled)).toHaveAttribute('aria-expanded', 'true');
    const opened = this.opened(cancelled);
    await expect(opened.getByRole('status')).toHaveText(SALE_CANCELLED);
    await expect(opened.getByRole('button', { name: 'Annuler la vente', exact: true })).toHaveCount(0);
  }

  /** « Voir le bilan », in the message of the cancelled sale. */
  async showTheReport(sale: ListedSale): Promise<void> {
    await this.opened({ ...sale, cancelled: true }).getByRole('button', { name: 'Voir le bilan', exact: true }).click();
  }

  private opened(sale: ListedSale): Locator {
    return this.region().getByRole('region', { name: summary(sale) });
  }

  private region(): Locator {
    return this.page.getByRole('region', { name: 'Ventes', exact: true });
  }

  // While the sales are read, the section holds no other button than the sales.
  private saleButtons(): Locator {
    return this.region().getByRole('button');
  }

  private saleButton(sale: ListedSale): Locator {
    return this.region().getByRole('button', { name: summary(sale) });
  }
}

// « 15:42 Espèces 4,00 € », or « 15:42 Espèces Annulée à 15:44 4,00 € ». The amounts are formatted with non-breaking
// spaces, which an accessible name keeps: any white space matches.
function summary(sale: ListedSale): RegExp {
  const cancellation = sale.cancelled ? String.raw`\s+Annulée\s+à\s+${TIME}` : '';
  return new RegExp(`^${TIME}\\s+${sale.paymentMethod}${cancellation}\\s+${spaced(sale.total)}$`);
}

function spaced(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join(String.raw`\s+`);
}
