import { expect, type Locator, type Page, type Request } from '@playwright/test';

/** What the phone asked to refund: the cup return id it drew and the number of returned cups. */
export type CupReturnSent = { cupReturnId: string; cups: number };

/**
 * What the API answered to a refund: `cupReturnId` is the cup return the phone sent, `id`, `cups` and `refundCents` the
 * cup return the API recorded.
 */
export type CupReturnAnswer = { cupReturnId: string; status: number; id: string; cups: number; refundCents: number };

/** What the API answered to a refund it refused: the codes of its problem detail (`STAND_CLOSED`). */
export type CupReturnRefusal = { cupReturnId: string; status: number; errors: string[] };

const CUP_RETURNS = /\/api\/cash-registers\/[^/]+\/cup-returns$/;

const CUP_RETURN_MAYBE_NOT_RECORDED = "Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez.";

/**
 * The returned cups on the volunteer cash register, apart from the order: the « Gobelets rendus » frame under
 * « Gobelets », with « 1,00 € par gobelet », « − », the number of returned cups and « + », « Rembourser la consigne »
 * from 1 cup, and what to give back once refunded (« 2 gobelets rendus. Rendez 2,00 € au client. »); the dialog that
 * asks « Rembourser la consigne de 2 gobelets ? » with « Rembourser » and « Annuler ».
 *
 * While the dialog is open, and until it has faded out, the rest of the screen is hidden from the roles: every locator
 * of the frame waits for it to come back.
 *
 * The cash register reads no cup return back (only the report of the organizer counts them): what the phone sent and
 * what the API answered to each refund is observed on the network of the phone, the proof on the phone that a cup
 * return was recorded, or was refused.
 */
export class CashRegisterCupReturn {
  private readonly sent: CupReturnSent[] = [];
  private readonly answers: CupReturnAnswer[] = [];
  private readonly lostAnswers: CupReturnAnswer[] = [];
  private readonly refusals: CupReturnRefusal[] = [];

  constructor(private readonly page: Page) {
    page.on('request', (request) => {
      if (isACupReturn(request)) this.sent.push(sentBy(request));
    });
    page.on('response', async (response) => {
      const request = response.request();
      if (!isACupReturn(request)) return;
      const body: unknown = await response.json().catch(() => ({}));
      if (!response.ok()) this.refusals.push(refusalOf(request, response.status(), body));
      this.answers.push(answerOf(request, response.status(), body));
    });
  }

  /**
   * The next refund reaches the server, which records the cup return, but its answer never reaches the phone, as when
   * the network drops on the way back.
   */
  async loseTheNextAnswer(): Promise<void> {
    await this.page.route(
      CUP_RETURNS,
      async (route) => {
        const response = await route.fetch();
        this.lostAnswers.push(answerOf(route.request(), response.status(), await response.json()));
        await route.abort('internetdisconnected');
      },
      { times: 1 },
    );
  }

  /** Taps « + » or « − » on « Gobelets rendus » until it reads `cups`: no figure is ever typed. */
  async setReturnedCups(cups: number): Promise<void> {
    const count = this.count();
    await expect(count).toHaveText(/^\d+$/);
    let current = Number(await count.textContent());
    while (current !== cups) {
      const tap = current < cups ? 'Ajouter un gobelet rendu' : 'Retirer un gobelet rendu';
      await this.frame().getByRole('button', { name: tap, exact: true }).click();
      current += current < cups ? 1 : -1;
      await expect(count).toHaveText(String(current));
    }
  }

  /** « Rembourser la consigne »: the question shows, nothing is recorded yet. */
  async ask(): Promise<void> {
    await this.offer().click();
  }

  /** « Rembourser » in the dialog. */
  async confirm(): Promise<void> {
    await this.dialog().getByRole('button', { name: 'Rembourser', exact: true }).click();
  }

  /** « Annuler » in the dialog. */
  async keepCounting(): Promise<void> {
    await this.dialog().getByRole('button', { name: 'Annuler', exact: true }).click();
  }

  /** « Gobelets rendus » and the cup deposit refunded for each returned cup: `1,00 €`. */
  async expectOffered(cupDeposit: string): Promise<void> {
    await expect(this.frame()).toBeVisible();
    await expect(this.frame().getByText(`${cupDeposit} par gobelet`, { exact: true })).toBeVisible();
    await expect(this.frame().getByRole('button', { name: 'Ajouter un gobelet rendu', exact: true })).toBeEnabled();
  }

  /** Neither « Gobelets rendus » nor « Rembourser la consigne » anywhere on the cash register. */
  async expectNotOffered(): Promise<void> {
    await expect(this.frame()).toHaveCount(0);
    await expect(this.page.getByText(/Gobelets rendus|Rembourser la consigne/)).toHaveCount(0);
  }

  async expectReturnedCups(cups: number): Promise<void> {
    await expect(this.count()).toHaveText(String(cups));
  }

  /** « Rembourser la consigne » is offered under the returned cups. */
  async expectRefundOffered(): Promise<void> {
    await expect(this.offer()).toBeEnabled();
  }

  /** No « Rembourser la consigne », and no question either. */
  async expectRefundNotOffered(): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
    await expect(this.offer()).toHaveCount(0);
  }

  /** The dialog is named by its question: « Rembourser la consigne de 2 gobelets ? », « … de 1 gobelet ? ». */
  async expectAsked(cups: number): Promise<void> {
    const question = `Rembourser la consigne de ${cups} ${cups > 1 ? 'gobelets' : 'gobelet'} ?`;
    const asked = this.page.getByRole('dialog', { name: question, exact: true });
    await expect(asked).toBeVisible();
    await expect(asked.getByRole('button', { name: 'Rembourser', exact: true })).toBeEnabled();
    await expect(asked.getByRole('button', { name: 'Annuler', exact: true })).toBeEnabled();
  }

  async expectNoLongerAsked(): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
  }

  /** The alert of the dialog, which stays open on its question. */
  async expectCupReturnMaybeNotRecorded(): Promise<void> {
    await expect(this.dialog().getByRole('alert').filter({ hasText: CUP_RETURN_MAYBE_NOT_RECORDED })).toHaveText(
      CUP_RETURN_MAYBE_NOT_RECORDED,
    );
  }

  /** `amount` as the reminder reads it: `2,00 €`. The dialog is gone, the reminder is a status of the frame. */
  async expectReminderToGiveBack(cups: number, amount: string): Promise<void> {
    await expect(this.dialog()).toHaveCount(0);
    await expect(this.frame().getByRole('status')).toHaveText(reminderOf(cups, amount));
  }

  /** Nothing on the cash register tells what to give back for returned cups. */
  async expectNoReminder(): Promise<void> {
    await expect(this.page.getByText(/^\d+ gobelets? rendus?\. Rendez .* au client\.$/)).toHaveCount(0);
  }

  /** The phone never asked the API to record a cup return. */
  expectNoCupReturnSent(): void {
    expect(this.sent).toEqual([]);
  }

  /** The phone asked once to refund `cups` returned cups, and the API recorded that cup return (201), for `refundCents`. */
  async expectCupReturnRecorded(cupReturn: { cups: number; refundCents: number }): Promise<void> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the refund' }).toBeGreaterThan(0);
    expect(this.sent).toHaveLength(1);
    const [sent] = this.sent;
    expect(sent.cups).toBe(cupReturn.cups);
    expect(this.answers).toEqual([{ ...sent, status: 201, id: sent.cupReturnId, ...cupReturn }]);
  }

  /** The phone asked once to refund `cups` returned cups, and the API refused it (409) as the stand is closed. */
  async expectCupReturnRefusedAsTheStandIsClosed(cups: number): Promise<void> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the refund' }).toBeGreaterThan(0);
    expect(this.sent).toHaveLength(1);
    const [sent] = this.sent;
    expect(sent.cups).toBe(cups);
    expect(this.refusals).toEqual([{ cupReturnId: sent.cupReturnId, status: 409, errors: ['STAND_CLOSED'] }]);
  }

  /**
   * The refund whose answer was lost and the one sent again are the same cup return: both carried the same cup return
   * id and number of cups, the server recorded the first (201), and answered the second (201) with that same cup return.
   */
  async expectOneCupReturnRecordedAcrossTheRetry(cupReturn: { cups: number; refundCents: number }): Promise<void> {
    await expect.poll(() => this.answers.length, { message: 'an answer to the refund sent again' }).toBeGreaterThan(0);
    expect(this.lostAnswers).toHaveLength(1);
    const [lost] = this.lostAnswers;
    const recorded = { cupReturnId: lost.cupReturnId, status: 201, id: lost.cupReturnId, ...cupReturn };
    expect(lost).toEqual(recorded);
    expect(this.sent).toEqual([
      { cupReturnId: lost.cupReturnId, cups: cupReturn.cups },
      { cupReturnId: lost.cupReturnId, cups: cupReturn.cups },
    ]);
    expect(this.answers).toEqual([recorded]);
  }

  private frame(): Locator {
    return this.page.getByRole('group', { name: 'Gobelets rendus', exact: true });
  }

  /** « Rembourser la consigne » of the frame, not « Rembourser » of the dialog. */
  private offer(): Locator {
    return this.frame().getByRole('button', { name: 'Rembourser la consigne', exact: true });
  }

  private dialog(): Locator {
    return this.page.getByRole('dialog', { name: /^Rembourser la consigne de \d+ gobelets? \?$/ });
  }

  /** The count between « − » and « + »: the only text of the frame made of digits alone. */
  private count(): Locator {
    return this.frame().getByText(/^\d+$/);
  }
}

function reminderOf(cups: number, amount: string): string {
  return `${cups} ${cups > 1 ? 'gobelets rendus' : 'gobelet rendu'}. Rendez ${amount} au client.`;
}

function isACupReturn(request: Request): boolean {
  return request.method() === 'POST' && CUP_RETURNS.test(request.url());
}

/** A refusal answers a problem detail: its status alone tells no cup return was recorded. */
function answerOf(request: Request, status: number, body: unknown): CupReturnAnswer {
  const { id = '', cups = 0, refundCents = 0 } = body as Partial<CupReturnAnswer>;
  return { cupReturnId: sentBy(request).cupReturnId, status, id, cups, refundCents };
}

function refusalOf(request: Request, status: number, body: unknown): CupReturnRefusal {
  const { errors = [] } = body as { errors?: string[] };
  return { cupReturnId: sentBy(request).cupReturnId, status, errors };
}

function sentBy(request: Request): CupReturnSent {
  const { cupReturnId, cups } = request.postDataJSON() as CupReturnSent;
  return { cupReturnId, cups };
}
