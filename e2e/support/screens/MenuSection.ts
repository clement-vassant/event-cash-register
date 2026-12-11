import { expect, type Locator, type Page } from '@playwright/test';

export type MenuCategory = 'Boissons' | 'Nourriture';

export type MenuItemForm = {
  name: string;
  category: MenuCategory;
  /** As the organizer types it, in euros: `2,00`. */
  price: string;
};

export type MenuItemField = 'name' | 'price';

/** The « Carte » section of the event page (`/admin/events/{id}`): the menu and its add form. */
export class MenuSection {
  constructor(private readonly page: Page) {}

  async add(item: MenuItemForm): Promise<void> {
    const form = this.addForm();
    await this.fillIn(form, item);
    await form.getByRole('button', { name: 'Ajouter à la carte' }).click();
  }

  async revise(currentName: string, item: MenuItemForm): Promise<void> {
    await this.region().getByRole('button', { name: `Modifier ${currentName}`, exact: true }).click();
    const form = this.region().getByRole('form', { name: `Corriger ${currentName}`, exact: true });
    await this.fillIn(form, item);
    await form.getByRole('button', { name: 'Enregistrer' }).click();
  }

  async remove(name: string): Promise<void> {
    await this.region().getByRole('button', { name: `Retirer ${name}`, exact: true }).click();
    const confirmation = this.region().getByRole('group', { name: `Retirer « ${name} » de la carte ?`, exact: true });
    await confirmation.getByRole('button', { name: 'Retirer', exact: true }).click();
  }

  /**
   * The section announces each saved change once the API has stored it and the menu has been read again.
   * Waiting for it keeps the next action from racing the reload of the menu.
   */
  async expectAnnouncement(message: string): Promise<void> {
    await expect(this.region().getByRole('status')).toHaveText(message);
  }

  async expectItem(item: { name: string; category: MenuCategory; price: string }): Promise<void> {
    const row = this.item(item.name);
    await expect(row).toBeVisible();
    await expect(row.getByText(item.price, { exact: true })).toBeVisible();
    await expect(row.getByText(item.category, { exact: true })).toBeVisible();
  }

  /** The menu lists exactly these items, in this order. */
  async expectItems(names: string[]): Promise<void> {
    const rows = this.region().getByRole('list', { name: 'Articles de la carte' }).getByRole('listitem');
    await expect(rows).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      await expect(rows.nth(index).getByText(name, { exact: true }).first()).toBeVisible();
    }
  }

  async expectNoItem(name: string): Promise<void> {
    await expect(this.item(name)).toHaveCount(0);
  }

  /** The menu of an open event: it says so, and offers neither « Ajouter un article », « Modifier » nor « Retirer ». */
  async expectFrozen(): Promise<void> {
    const region = this.region();
    await expect(region.getByText('La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus.', { exact: true })).toBeVisible();
    await expect(this.addForm()).toHaveCount(0);
    await expect(region.getByRole('button', { name: /^(Ajouter|Modifier|Retirer)/ })).toHaveCount(0);
  }

  /** The refusal is shown under the field of the add form and announced with it (aria-describedby). */
  async expectAddRefused(field: MenuItemField, message: string): Promise<void> {
    const input = this.field(this.addForm(), field);
    await expect(this.addForm().getByText(message, { exact: true })).toBeVisible();
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(new RegExp(escapeRegExp(message)));
  }

  private region(): Locator {
    return this.page.getByRole('region', { name: 'Carte', exact: true });
  }

  private addForm(): Locator {
    return this.region().getByRole('form', { name: 'Ajouter un article' });
  }

  // The name also sits, visually hidden, in the row's « Modifier » and « Retirer » buttons: the row is the list
  // item that holds that exact text.
  private item(name: string): Locator {
    return this.region()
      .getByRole('list', { name: 'Articles de la carte' })
      .getByRole('listitem')
      .filter({ has: this.page.getByText(name, { exact: true }) });
  }

  private async fillIn(form: Locator, item: MenuItemForm): Promise<void> {
    await this.field(form, 'name').fill(item.name);
    await form.getByRole('radio', { name: item.category, exact: true }).check();
    await this.field(form, 'price').fill(item.price);
  }

  private field(form: Locator, field: MenuItemField): Locator {
    const labels: Record<MenuItemField, string> = { name: 'Nom', price: 'Prix (€)' };
    return form.getByLabel(labels[field], { exact: true });
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
