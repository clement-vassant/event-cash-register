import { expect, type Locator, type Page } from '@playwright/test';

/** What the recap « Reprendre « … » ? » says the event will take, as each line reads. */
export type StandSetupRecap = {
  /** `2 articles`. */
  menu: string;
  /** `2,00 € au lieu de : aucune`, or `aucune, comme maintenant`. */
  cupDeposit: string;
  /** `non accepté au lieu de : accepté`, or `accepté, comme maintenant`. */
  cardPayment: string;
};

/**
 * On the page of an event in preparation whose menu is empty: the region « Reprendre la carte et les réglages d'un
 * événement », its dialog that lists the events to copy from, the recap of the one chosen, and the banner once copied.
 */
export class StandSetupCopy {
  constructor(private readonly page: Page) {}

  /** « Choisir un événement »: the list of the events to copy from shows. */
  async choose(): Promise<void> {
    await this.region().getByRole('button', { name: 'Choisir un événement', exact: true }).click();
    await expect(this.listDialog()).toBeVisible();
  }

  /** The button of the event, in the list: its recap shows, nothing is copied yet. */
  async review(eventName: string): Promise<void> {
    await this.entry(eventName).click();
    await expect(this.recapDialog(eventName)).toBeVisible();
  }

  /** « Reprendre », in the recap. */
  async confirm(eventName: string): Promise<void> {
    await this.recapDialog(eventName).getByRole('button', { name: 'Reprendre', exact: true }).click();
  }

  async expectOffered(): Promise<void> {
    await expect(this.region()).toBeVisible();
    await expect(this.region().getByRole('button', { name: 'Choisir un événement', exact: true })).toBeVisible();
  }

  async expectNotOffered(): Promise<void> {
    await expect(this.region()).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: 'Choisir un événement', exact: true })).toHaveCount(0);
  }

  /** The event is in the list, its button described by what it holds: `2 articles · consigne gobelet : 2,00 €`. */
  async expectEventOffered(eventName: string, contents: string): Promise<void> {
    await expect(this.entry(eventName)).toBeVisible();
    // The amounts are formatted with a non-breaking space before « € », which a regular expression does not normalize.
    const anySpace = escapeRegExp(contents).replace(/ /g, '\\s+');
    await expect(this.entry(eventName)).toHaveAccessibleDescription(new RegExp(anySpace));
  }

  async expectEventNotOffered(eventName: string): Promise<void> {
    await expect(this.list().getByRole('listitem').first()).toBeVisible();
    await expect(this.entry(eventName)).toHaveCount(0);
  }

  async expectRecap(eventName: string, recap: StandSetupRecap): Promise<void> {
    const dialog = this.recapDialog(eventName);
    await expect(this.recapLine(dialog, 'Carte')).toHaveText(recap.menu);
    await expect(this.recapLine(dialog, 'Consigne gobelet')).toHaveText(recap.cupDeposit);
    await expect(this.recapLine(dialog, 'Paiement par carte bancaire')).toHaveText(recap.cardPayment);
  }

  /** The page banner, once the event has been read again, and no dialog left open. */
  async expectCopiedAnnouncement(eventName: string): Promise<void> {
    const message = `Carte et réglages de « ${eventName} » repris.`;
    await expect(this.page.getByRole('status').filter({ hasText: new RegExp(`^${escapeRegExp(message)}$`) })).toBeVisible();
    await expect(this.page.getByRole('dialog')).toHaveCount(0);
  }

  private region(): Locator {
    return this.page.getByRole('region', { name: "Reprendre la carte et les réglages d'un événement", exact: true });
  }

  private listDialog(): Locator {
    return this.page.getByRole('dialog', { name: 'Reprendre la carte et les réglages', exact: true });
  }

  private list(): Locator {
    return this.listDialog().getByRole('list', { name: 'Événements à reprendre', exact: true });
  }

  // The button's name is the event's name alone: its date and contents are its description.
  private entry(eventName: string): Locator {
    return this.list().getByRole('button', { name: eventName, exact: true });
  }

  private recapDialog(eventName: string): Locator {
    return this.page.getByRole('dialog', { name: `Reprendre « ${eventName} » ?`, exact: true });
  }

  // The recap is a <dl>: a definition has no accessible name of its own, so it is found next to its term.
  private recapLine(dialog: Locator, term: string): Locator {
    return dialog
      .getByRole('term')
      .filter({ hasText: new RegExp(`^${escapeRegExp(term)}$`) })
      .locator('xpath=following-sibling::dd[1]');
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
