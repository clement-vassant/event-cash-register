import { expect, type Locator, type Page, type Request, type Response } from '@playwright/test';

export type PaymentMethod = 'CASH' | 'CARD';

/** What the API answered to a payment: `id` is the sale it recorded, `saleId` the one the phone sent. */
export type SaleAnswer = { saleId: string; status: number; id: string; totalCents: number; paymentMethod: PaymentMethod };

const SALES = /\/api\/cash-registers\/[^/]+\/sales\/(cash|card)$/;

/**
 * The payment of the order, in the « Commande » bar of the volunteer cash register: « Espèces » and « Carte », the card
 * step (« Saisissez … sur le terminal de paiement », « Paiement accepté », « Annuler »), « Vente enregistrée », and
 * « Réessayer » when the answer of a payment was lost.
 *
 * Nothing in the API reads sales back: what the phone sent and what the API answered to each payment is observed on
 * the network of the phone, the only proof that a sale was recorded.
 */
export class CashRegisterPayment {
  private readonly sent: string[] = [];
  private readonly answers: SaleAnswer[] = [];
  private readonly lostAnswers: SaleAnswer[] = [];

  constructor(private readonly page: Page) {
    page.on('request', (request) => {
      if (isASale(request)) this.sent.push(saleIdOf(request));
    });
    page.on('response', async (response) => {
      if (isASale(response.request())) this.answers.push(await answerOf(response.request(), response));
    });
  }

  /**
   * The next payment reaches the server, which records it, but its answer never reaches the phone, as when the network
   * drops on the way back.
   */
  async loseTheNextAnswer(): Promise<void> {
    await this.page.route(
      SALES,
      async (route) => {
        const response = await route.fetch();
        this.lostAnswers.push({ ...((await response.json()) as SaleAnswer), saleId: saleIdOf(route.request()), status: response.status() });
        await route.abort('internetdisconnected');
      },
      { times: 1 },
    );
  }

  async payInCash(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Espèces', exact: true }).click();
  }

  /** « Carte » is also the heading of the menu: the button is the one of the order bar. */
  async chooseCard(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Carte', exact: true }).click();
  }

  async confirmCardAccepted(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Paiement accepté', exact: true }).click();
  }

  async cancelCard(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Annuler', exact: true }).click();
  }

  async retry(): Promise<void> {
    await this.orderBar().getByRole('button', { name: 'Réessayer', exact: true }).click();
  }

  /** `amount` as the card step reads it: `8,50 €`. */
  async expectAmountToTypeOnTheTerminal(amount: string): Promise<void> {
    await expect(this.orderBar().getByText(`Saisissez ${amount} sur le terminal de paiement`, { exact: true })).toBeVisible();
    await expect(this.orderBar().getByRole('button', { name: 'Paiement accepté', exact: true })).toBeVisible();
  }

  /** Back to « Espèces » and « Carte », the card step gone. */
  async expectPaymentsOffered(): Promise<void> {
    await expect(this.orderBar().getByText(/^Saisissez .* sur le terminal de paiement$/)).toHaveCount(0);
    await expect(this.orderBar().getByRole('button', { name: 'Espèces', exact: true })).toBeEnabled();
    await expect(this.orderBar().getByRole('button', { name: 'Carte', exact: true })).toBeEnabled();
  }

  /** « Espèces » alone: the order bar holds no « Carte » button, and no card step. */
  async expectOnlyCashOffered(): Promise<void> {
    await expect(this.orderBar().getByRole('button', { name: 'Espèces', exact: true })).toBeEnabled();
    await expect(this.orderBar().getByRole('button', { name: 'Carte', exact: true })).toHaveCount(0);
    await expect(this.orderBar().getByText(/^Saisissez .* sur le terminal de paiement$/)).toHaveCount(0);
  }

  async expectNoPaymentOffered(): Promise<void> {
    await expect(this.orderBar().getByRole('status').filter({ hasText: /^Total : / })).toHaveAttribute('aria-busy', 'false');
    await expect(this.orderBar().getByRole('button', { name: 'Espèces', exact: true })).toHaveCount(0);
    await expect(this.orderBar().getByRole('button', { name: 'Carte', exact: true })).toHaveCount(0);
  }

  async expectNoSaleRecordedNotice(): Promise<void> {
    await expect(this.orderBar().getByText('Vente enregistrée', { exact: true })).toHaveCount(0);
  }

  async expectSaleRecordedNotice(): Promise<void> {
    await expect(this.orderBar().getByRole('status').filter({ hasText: 'Vente enregistrée' })).toHaveText('Vente enregistrée');
  }

  async expectSaleMaybeNotRecorded(): Promise<void> {
    const message = "Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez.";
    await expect(this.orderBar().getByRole('alert').filter({ hasText: message })).toHaveText(message);
    await expect(this.orderBar().getByRole('button', { name: 'Réessayer', exact: true })).toBeEnabled();
  }

  /** The last payment of the phone was answered 201, with this total and this payment method. Returns the answer. */
  async expectSaleRecorded(sale: { totalCents: number; paymentMethod: PaymentMethod }): Promise<SaleAnswer> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the payment' }).toBeGreaterThan(0);
    const answer = this.answers[this.answers.length - 1];
    expect(answer).toMatchObject({ status: 201, ...sale });
    expect(answer.id).toBe(answer.saleId);
    return answer;
  }

  /** The phone never sent a payment. */
  expectNoSaleSent(): void {
    expect(this.sent).toEqual([]);
  }

  /**
   * The payment whose answer was lost and the retry are the same sale: both carried the same sale id, the server
   * recorded the first (201), and answered the retry with that same sale.
   */
  async expectOnlyOneSaleRecordedAcrossTheRetry(sale: { totalCents: number; paymentMethod: PaymentMethod }): Promise<void> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the retry' }).toBeGreaterThan(0);
    expect(this.lostAnswers).toHaveLength(1);
    const [lost] = this.lostAnswers;
    expect(lost).toMatchObject({ status: 201, id: lost.saleId, ...sale });
    expect(this.sent).toEqual([lost.saleId, lost.saleId]);
    expect(this.answers).toHaveLength(1);
    expect(this.answers[0]).toMatchObject({ status: 201, id: lost.saleId, saleId: lost.saleId, ...sale });
  }

  private orderBar(): Locator {
    return this.page.getByRole('region', { name: 'Commande', exact: true });
  }
}

function isASale(request: Request): boolean {
  return request.method() === 'POST' && SALES.test(request.url());
}

function saleIdOf(request: Request): string {
  return (request.postDataJSON() as { saleId: string }).saleId;
}

async function answerOf(request: Request, response: Response): Promise<SaleAnswer> {
  // A refusal answers a problem detail: its status alone tells it is not a recorded sale.
  const body = (await response.json().catch(() => ({}))) as Partial<SaleAnswer>;
  return { id: '', totalCents: 0, paymentMethod: 'CASH', ...body, saleId: saleIdOf(request), status: response.status() };
}
