import { expect, type Locator, type Page, type Request } from '@playwright/test';

export type CancelledPaymentMethod = 'CASH' | 'CARD';

/** What the API answered to a cancellation: `saleId` is the sale the phone asked to cancel, `id` the one answered. */
export type CancellationAnswer = { saleId: string; status: number; id: string };

// A sale by its id, which the phone draws as a UUID: not the payments `…/sales/cash` and `…/sales/card`.
const CANCELLATION = /\/api\/cash-registers\/[^/]+\/sales\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

const PAID: Record<CancelledPaymentMethod, string> = { CASH: 'en espèces', CARD: 'par carte' };

const SALE_MAYBE_NOT_CANCELLED = "Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez.";

const SALE_ALREADY_CANCELLED = 'Cette vente est déjà annulée.';

/**
 * The cancellation of the sale just recorded, on the volunteer cash register: « Annuler la vente » next to « Vente
 * enregistrée » in the « Commande » bar, the dialog that asks « Annuler la vente de … en espèces ? » (or « … par
 * carte ? ») with « Annuler la vente » and « Garder la vente », and « Vente annulée. Si le client a payé, … », what to
 * give back, in the « Commande » bar once the sale is cancelled.
 *
 * Nothing in the API reads sales back: what the phone sent and what the API answered to each cancellation is observed
 * on the network of the phone, the only proof that a sale was cancelled, or was not.
 */
export class CashRegisterCancellation {
  private readonly sent: string[] = [];
  private readonly answers: CancellationAnswer[] = [];
  private readonly lostAnswers: CancellationAnswer[] = [];

  constructor(private readonly page: Page) {
    page.on('request', (request) => {
      if (isACancellation(request)) this.sent.push(saleIdOf(request));
    });
    page.on('response', async (response) => {
      const request = response.request();
      if (!isACancellation(request)) return;
      // A refusal answers a problem detail: its status alone tells the sale was not cancelled.
      const body = (await response.json().catch(() => ({}))) as { id?: string };
      this.answers.push({ id: body.id ?? '', saleId: saleIdOf(request), status: response.status() });
    });
  }

  /**
   * The next cancellation reaches the server, which cancels the sale, but its answer never reaches the phone, as when
   * the network drops on the way back.
   */
  async loseTheNextAnswer(): Promise<void> {
    await this.page.route(
      CANCELLATION,
      async (route) => {
        const response = await route.fetch();
        const body = (await response.json()) as { id: string };
        this.lostAnswers.push({ id: body.id, saleId: saleIdOf(route.request()), status: response.status() });
        await route.abort('internetdisconnected');
      },
      { times: 1 },
    );
  }

  /** « Annuler la vente » next to « Vente enregistrée »: the question shows, nothing is cancelled yet. */
  async ask(): Promise<void> {
    await this.offer().click();
  }

  /** « Annuler la vente » in the dialog. */
  async confirm(): Promise<void> {
    await this.dialog().getByRole('button', { name: 'Annuler la vente', exact: true }).click();
  }

  /** « Garder la vente » in the dialog. */
  async keep(): Promise<void> {
    await this.dialog().getByRole('button', { name: 'Garder la vente', exact: true }).click();
  }

  /** « Annuler la vente » is offered in the « Commande » bar. */
  async expectOffered(): Promise<void> {
    await expect(this.offer()).toBeEnabled();
  }

  /** No « Annuler la vente » on the cash register, and no question either. */
  async expectNotOffered(): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
    await expect(this.page.getByRole('button', { name: 'Annuler la vente', exact: true })).toHaveCount(0);
  }

  /** `amount` as the question reads it: `6,00 €`. The dialog is named by its question. */
  async expectAsked(amount: string, paymentMethod: CancelledPaymentMethod): Promise<void> {
    const question = `Annuler la vente de ${amount} ${PAID[paymentMethod]} ?`;
    const asked = this.page.getByRole('dialog', { name: question, exact: true });
    await expect(asked).toBeVisible();
    await expect(asked.getByRole('button', { name: 'Annuler la vente', exact: true })).toBeEnabled();
    await expect(asked.getByRole('button', { name: 'Garder la vente', exact: true })).toBeEnabled();
  }

  async expectNoLongerAsked(): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
  }

  /** The alert of the dialog, which stays open. */
  async expectSaleMaybeNotCancelled(): Promise<void> {
    await expect(this.dialog().getByRole('alert').filter({ hasText: SALE_MAYBE_NOT_CANCELLED })).toHaveText(SALE_MAYBE_NOT_CANCELLED);
  }

  /** `amount` as the reminder reads it: `6,00 €`. The dialog is gone, the reminder is a status of the « Commande » bar. */
  async expectReminderToGiveBack(amount: string, paymentMethod: CancelledPaymentMethod): Promise<void> {
    const reminder = reminderOf(amount, paymentMethod);
    await expect(this.dialog()).toHaveCount(0);
    await expect(this.orderBar().getByRole('status').filter({ hasText: 'Vente annulée' })).toHaveText(reminder);
  }

  /** The dialog is gone; « Cette vente est déjà annulée. » is an alert of the « Commande » bar, which no longer offers to cancel. */
  async expectAlreadyCancelled(): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
    await expect(this.orderBar().getByRole('alert')).toHaveText(SALE_ALREADY_CANCELLED);
    await expect(this.offer()).toHaveCount(0);
  }

  /** Nothing on the cash register reads « Vente annulée ». */
  async expectNoReminder(): Promise<void> {
    await expect(this.page.getByText(/Vente annulée/)).toHaveCount(0);
  }

  /** The phone never asked the API to cancel a sale. */
  expectNoCancellationSent(): void {
    expect(this.sent).toEqual([]);
  }

  /** The phone asked once to cancel the sale `saleId`, and the API answered 200 with that same sale. */
  async expectSaleCancelled(saleId: string): Promise<void> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the cancellation' }).toBeGreaterThan(0);
    expect(this.sent).toEqual([saleId]);
    expect(this.answers).toEqual([{ saleId, status: 200, id: saleId }]);
  }

  /**
   * The cancellation whose answer was lost and the one sent again are the same sale `saleId`: the server cancelled it
   * the first time (200), and refused the second (409) as the sale was already cancelled.
   */
  async expectRetryRefusedAsAlreadyCancelled(saleId: string): Promise<void> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the cancellation sent again' }).toBeGreaterThan(0);
    expect(this.lostAnswers).toEqual([{ saleId, status: 200, id: saleId }]);
    expect(this.sent).toEqual([saleId, saleId]);
    expect(this.answers).toEqual([{ saleId, status: 409, id: '' }]);
  }

  /** « Annuler la vente » of the « Commande » bar, not the one of the dialog. */
  private offer(): Locator {
    return this.orderBar().getByRole('button', { name: 'Annuler la vente', exact: true });
  }

  private dialog(): Locator {
    return this.page.getByRole('dialog', { name: /^Annuler la vente de .* \?$/ });
  }

  private orderBar(): Locator {
    return this.page.getByRole('region', { name: 'Commande', exact: true });
  }
}

function reminderOf(amount: string, paymentMethod: CancelledPaymentMethod): string {
  return paymentMethod === 'CASH'
    ? `Vente annulée. Si le client a payé, rendez-lui ${amount}.`
    : `Vente annulée. Si le client a payé, remboursez ${amount} sur le terminal de paiement.`;
}

function isACancellation(request: Request): boolean {
  return request.method() === 'DELETE' && CANCELLATION.test(request.url());
}

function saleIdOf(request: Request): string {
  return CANCELLATION.exec(request.url())?.[1] ?? '';
}
