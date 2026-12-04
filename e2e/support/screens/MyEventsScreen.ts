import { expect, type Locator, type Page } from '@playwright/test';

/** `/admin/events`: « Mes événements », the list of the organization's events, where the organizer lands. */
export class MyEventsScreen {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/admin/events');
  }

  async expectDisplayed(): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/events$/);
    await expect(this.page.getByRole('heading', { level: 1, name: 'Mes événements' })).toBeVisible();
  }

  async startANewEvent(): Promise<void> {
    await this.page.getByRole('link', { name: 'Nouvel événement', exact: true }).click();
  }

  async openEvent(name: string): Promise<void> {
    await this.eventLink(name).click();
  }

  async expectEvent(event: { name: string; date: string; status: string }): Promise<void> {
    const row = this.row(event.name);
    await expect(row).toBeVisible();
    await expect(row.getByText(event.date, { exact: true })).toBeVisible();
    await expect(row.getByText(event.status, { exact: true })).toBeVisible();
  }

  /**
   * These events are listed in this order. The list is shared with every other test's events
   * (no database reset), so only their order relative to one another is checked.
   */
  async expectInThisOrder(names: string[]): Promise<void> {
    for (const name of names) await expect(this.row(name)).toBeVisible();
    await expect
      .poll(async () => {
        const rows = await this.rows().allTextContents();
        return rows.flatMap((text) => names.filter((name) => text.includes(name)));
      })
      .toEqual(names);
  }

  private rows(): Locator {
    return this.page.getByRole('list', { name: 'Mes événements', exact: true }).getByRole('listitem');
  }

  private row(name: string): Locator {
    return this.rows().filter({ has: this.page.getByText(name, { exact: true }) });
  }

  private eventLink(name: string): Locator {
    return this.row(name).getByRole('link');
  }
}
