import { expect, type Locator, type Page } from '@playwright/test';

export type NewEventForm = {
  name: string;
  /** ISO calendar day, as a date input takes it: `2027-06-14`. */
  date: string;
  /** As the organizer types it, in euros: `150,00`. */
  cashFloat: string;
  volunteerAccessCode: string;
};

export type NewEventField = keyof NewEventForm;

/** `/admin/events/new`: the « Nouvel événement » form. */
export class NewEventScreen {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/admin/events/new');
  }

  async expectDisplayed(): Promise<void> {
    await expect(this.page).toHaveURL(/\/admin\/events\/new$/);
    await expect(this.page.getByRole('heading', { name: 'Nouvel événement' })).toBeVisible();
  }

  async fillIn(form: NewEventForm): Promise<void> {
    await this.field('name').fill(form.name);
    await this.field('date').fill(form.date);
    await this.field('cashFloat').fill(form.cashFloat);
    await this.field('volunteerAccessCode').fill(form.volunteerAccessCode);
  }

  async submit(): Promise<void> {
    await this.page.getByRole('button', { name: "Préparer l'événement" }).click();
  }

  /** The error is shown under the field and announced with it (aria-describedby). */
  async expectError(field: NewEventField, message: string): Promise<void> {
    await expect(this.page.getByText(message, { exact: true })).toBeVisible();
    await expect(this.field(field)).toHaveAttribute('aria-invalid', 'true');
    await expect(this.field(field)).toHaveAccessibleDescription(new RegExp(escapeRegExp(message)));
  }

  async expectNoError(field: NewEventField): Promise<void> {
    await expect(this.field(field)).not.toHaveAttribute('aria-invalid', 'true');
  }

  async expectValue(field: NewEventField, value: string): Promise<void> {
    await expect(this.field(field)).toHaveValue(value);
  }

  private field(field: NewEventField): Locator {
    const labels: Record<NewEventField, string> = {
      name: "Nom de l'événement",
      date: 'Date',
      cashFloat: 'Fond de caisse (€)',
      volunteerAccessCode: "Code d'accès bénévoles",
    };
    return this.page.getByLabel(labels[field], { exact: true });
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
