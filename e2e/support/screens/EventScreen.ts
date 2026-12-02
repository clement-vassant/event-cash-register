import { expect, type Locator, type Page } from '@playwright/test';

/** `/admin/events/{id}`: the page of one event, as the organizer sees it. */
export class EventScreen {
  constructor(private readonly page: Page) {}

  /** `query`, like `?from=menu`, is kept as is: the app has to bring the organizer back to this exact address. */
  async open(eventId: string, query = ''): Promise<void> {
    await this.page.goto(`/admin/events/${eventId}${query}`);
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async expectDisplayedAt(eventId: string, query: string, name: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(`/admin/events/${eventId}${escapeRegExp(query)}$`));
    await expect(this.page.getByRole('heading', { level: 1, name })).toBeVisible();
  }

  async reload(): Promise<void> {
    await this.page.reload();
  }

  async expectDisplayed(name: string): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/events\/[0-9a-f-]{36}$/);
    await expect(this.page.getByRole('heading', { level: 1, name })).toBeVisible();
  }

  async expectStatus(status: string): Promise<void> {
    await expect(this.page.getByText(status, { exact: true })).toBeVisible();
  }

  async expectDetail(term: string, value: string): Promise<void> {
    await expect(this.detail(term)).toHaveText(value);
  }

  async expectEmptyMenu(): Promise<void> {
    const menu = this.page.getByRole('region', { name: 'Carte' });
    await expect(menu).toBeVisible();
    await expect(menu.getByText("Aucun article sur la carte pour l'instant.")).toBeVisible();
  }

  // The details are a <dl>: a definition has no accessible name of its own, so it is found next to its term.
  private detail(term: string): Locator {
    return this.page
      .getByRole('term')
      .filter({ hasText: new RegExp(`^${term}$`) })
      .locator('xpath=following-sibling::dd[1]');
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
