import { expect, type Locator, type Page } from '@playwright/test';

export type ReportTitle = 'Bilan provisoire' | 'Bilan';

export type ReportLine = { name: string; quantitySold: number; amount: string };

/**
 * `/admin/events/{id}/report`: the report of an event, « Bilan provisoire » while its stand is open, « Bilan » once
 * closed. It is reached from the event page, through the button of the same name.
 */
export class EventReportScreen {
  constructor(private readonly page: Page) {}

  /** The button of the event page that leads here. */
  async openFromTheEventPage(title: ReportTitle): Promise<void> {
    await this.page.getByRole('link', { name: title, exact: true }).click();
  }

  async expectOfferedOnTheEventPage(title: ReportTitle): Promise<void> {
    await expect(this.page.getByRole('link', { name: title, exact: true })).toBeVisible();
  }

  async expectDisplayed(title: ReportTitle, eventName: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}\/report$/);
    await expect(this.page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
    await expect(this.page.getByText(eventName, { exact: true })).toBeVisible();
  }

  /** The title of the report holds the focus, as when « Voir le bilan » leads back up to it. */
  async expectTitleFocused(title: ReportTitle): Promise<void> {
    await expect(this.page.getByRole('heading', { level: 1, name: title, exact: true })).toBeFocused();
  }

  /** A provisional report can be computed again, a final one cannot. */
  async expectRefreshable(): Promise<void> {
    await expect(this.refreshButton()).toBeVisible();
  }

  async expectNotRefreshable(): Promise<void> {
    await expect(this.refreshButton()).toHaveCount(0);
  }

  /** `value` as the report reads it next to `term`: `11,00 €`, or a count. */
  async expectFigure(term: string, value: string): Promise<void> {
    await expect(this.figure(term)).toHaveText(value);
  }

  /** In the « Gobelets » section of the report: `value` as it reads next to each `term`, `2,00 €`, or a count. */
  async expectCupFigures(figures: [term: string, value: string][]): Promise<void> {
    const cups = this.page.getByRole('region', { name: 'Gobelets', exact: true });
    for (const [term, value] of figures) await expect(this.figure(term, cups)).toHaveText(value);
  }

  /** A line of text of the report, read whole: `2 ventes`, `Fond de caisse : 150,00 €`. */
  async expectLine(text: string): Promise<void> {
    await expect(this.page.getByText(text, { exact: true })).toBeVisible();
  }

  /** « Détail par article »: exactly these lines, in this order, then « Articles » and their total. */
  async expectDetail(lines: ReportLine[], itemsTotal: string): Promise<void> {
    const table = this.page.getByRole('table', { name: 'Détail par article', exact: true });
    const rows = table.getByRole('row');
    // The header row, one row per item, the « Articles » row.
    await expect(rows).toHaveCount(lines.length + 2);
    for (const [index, line] of lines.entries()) {
      const row = rows.nth(index + 1);
      await expect(row.getByRole('rowheader')).toHaveText(line.name);
      await expect(row.getByRole('cell')).toHaveText([String(line.quantitySold), line.amount]);
    }
    await expect(rows.last().getByRole('rowheader')).toHaveText('Articles');
    await expect(rows.last().getByRole('cell').last()).toHaveText(itemsTotal);
  }

  // The figures are <dl>: a definition has no accessible name of its own, so it is found next to its term.
  private figure(term: string, within: Page | Locator = this.page): Locator {
    return within
      .getByRole('term')
      .filter({ hasText: new RegExp(`^${term}$`) })
      .locator('xpath=following-sibling::dd[1]');
  }

  private refreshButton(): Locator {
    return this.page.getByRole('button', { name: 'Actualiser', exact: true });
  }
}
