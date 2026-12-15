import { cleanup, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { openTheCashRegister } from "../test/openTheCashRegister";
import { renderAppAt } from "../test/renderApp";
import {
  lastRequestTo,
  requestsSent,
  requestsTo,
  server,
} from "../test/server";
import {
  cancelASalePath,
  cancellationAnsweredOnce,
  cancellationFailsOnce,
  cancellationPending,
  cancellationRefusedOnce,
  cancellationSessionRefusedOnce,
  CREPE_ID,
  keptOnThePhone,
  keptOrderOnThePhone,
  LEMONADE_ID,
  payAnOrderByCardPath,
  payAnOrderInCashPath,
  standOpen,
  storedVolunteerToken,
  takeAnOrderPath,
  VILLAGE_FAIR_ACCESS_CODE,
  VILLAGE_FAIR_ID,
  volunteerCashRegisterPage,
  VOLUNTEER_TOKEN,
  type KeptOrder,
} from "../test/volunteerApi";
import {
  addButton,
  cancelSaleButton,
  cardButton,
  cardStep,
  cashButton,
  clearOrderButton,
  confirmCancellationButton,
  cupsLine,
  enterWith,
  findCancelDialog,
  findCancellingButton,
  findCashRegisterTitle,
  findDialogAlert,
  findOrderAlert,
  findSaleCancelled,
  findSaleRecorded,
  keepSaleButton,
  menuLine,
  orderBar,
  paymentAcceptedButton,
  queryCancelDialog,
  queryCancelSaleButton,
  queryConfirmCancellationButton,
  querySaleCancelled,
  querySaleRecorded,
  textsOf,
  waitForCancelDialogToClose,
  waitForTotal,
} from "../test/volunteerScreens";

const villageFairPage = volunteerCashRegisterPage(VILLAGE_FAIR_ID);
const orderPath = takeAnOrderPath(VILLAGE_FAIR_ID);
const cashPath = payAnOrderInCashPath(VILLAGE_FAIR_ID);
const cardPath = payAnOrderByCardPath(VILLAGE_FAIR_ID);

const CANCEL_4_EUROS_IN_CASH = "Annuler la vente de 4,00 € en espèces ?";
const CANCEL_4_EUROS_BY_CARD = "Annuler la vente de 4,00 € par carte ?";
const GIVE_BACK_4_EUROS =
  "Vente annulée. Si le client a payé, rendez-lui 4,00 €.";
const REFUND_4_EUROS =
  "Vente annulée. Si le client a payé, remboursez 4,00 € sur le terminal de paiement.";
const SALE_MAYBE_NOT_CANCELLED =
  "Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez.";
const SALE_NOT_FOUND_NOTICE = "Vente introuvable : elle n'est pas annulée.";
const SALE_ALREADY_CANCELLED = "Cette vente est déjà annulée.";
const SALE_ALREADY_RECORDED_NOTICE =
  "Cette commande était déjà encaissée : la vente est enregistrée.";

const oneCrepe: KeptOrder = { quantities: { [CREPE_ID]: 1 }, cups: 0 };
const twoLemonades: KeptOrder = { quantities: { [LEMONADE_ID]: 2 }, cups: 0 };
const twoLemonadesAndTwoCups: KeptOrder = {
  quantities: { [LEMONADE_ID]: 2 },
  cups: 2,
};

type SaleSent = KeptOrder & { saleId: string };

// Every sale the screen sent to the link of a payment method, oldest first.
async function salesSentTo(path: string): Promise<SaleSent[]> {
  return Promise.all(
    requestsTo("POST", path).map(
      (request) => request.clone().json() as Promise<SaleSent>,
    ),
  );
}

// Every cancellation the screen sent, wherever it went: the screen sends no other DELETE.
function cancellationsSent() {
  return requestsSent().filter(({ method }) => method === "DELETE");
}

async function lastOrderSent(): Promise<unknown> {
  return lastRequestTo("POST", orderPath).clone().json();
}

// As a volunteer who closes the tab and comes back to the cash register.
async function reloadThePage() {
  cleanup();
  const rendered = renderAppAt(villageFairPage);
  await findCashRegisterTitle("Village fair");
  return rendered;
}

// The volunteer just had the order paid: the cash register reads « Vente enregistrée » over a new, empty order.
async function payInCash(user: UserEvent) {
  await user.click(cashButton());
  await findSaleRecorded();
  await waitForTotal("Total : 0,00 €");
}

async function payByCard(user: UserEvent) {
  await user.click(cardButton());
  await user.click(paymentAcceptedButton());
  await findSaleRecorded();
  await waitForTotal("Total : 0,00 €");
}

// A volunteer who just had 2 « Lemonade 25 cl » paid in cash: a sale of 4,00 €.
async function aSaleOfTwoLemonadesInCash() {
  const opened = await openTheCashRegister({ kept: twoLemonades });
  await waitForTotal("Total : 4,00 €");
  await payInCash(opened.user);
  return opened;
}

async function aSaleOfTwoLemonadesByCard() {
  const opened = await openTheCashRegister({ kept: twoLemonades });
  await waitForTotal("Total : 4,00 €");
  await payByCard(opened.user);
  return opened;
}

async function startCancelling(user: UserEvent, question: string) {
  await user.click(cancelSaleButton());
  return findCancelDialog(question);
}

async function cancelAndConfirm(
  user: UserEvent,
  question: string = CANCEL_4_EUROS_IN_CASH,
) {
  await startCancelling(user, question);
  await user.click(confirmCancellationButton());
}

// A volunteer who cancelled the sale of 2 « Lemonade 25 cl » paid in cash, and got the order back.
async function aCancelledSaleOfTwoLemonadesInCash() {
  const opened = await aSaleOfTwoLemonadesInCash();
  await cancelAndConfirm(opened.user);
  await findSaleCancelled(GIVE_BACK_4_EUROS);
  await waitForTotal("Total : 4,00 €");
  return opened;
}

describe("Cancel a sale", () => {
  describe("only the sale just recorded on this phone is offered to cancel", () => {
    it("reads « Annuler la vente » in the order bar, next to a status that still reads « Vente enregistrée » only", async () => {
      await aSaleOfTwoLemonadesInCash();

      const saleRecorded = await findSaleRecorded();
      expect(saleRecorded).toHaveTextContent(/^Vente enregistrée$/);
      expect(cancelSaleButton()).toBeEnabled();
      expect(saleRecorded).not.toContainElement(cancelSaleButton());
    });

    it("offers « Annuler la vente » after a card payment too", async () => {
      await aSaleOfTwoLemonadesByCard();

      expect(cancelSaleButton()).toBeEnabled();
    });

    it("shows no « Annuler la vente » when the recorded sale gives no cancelASale link", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(sales.recordedWithoutCancelLinkOnce());

      await payInCash(user);

      expect(querySaleRecorded()).toBeInTheDocument();
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
    });

    it("no longer reads « Annuler la vente » once « Crêpe » is added to a new order", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      expect(cancelSaleButton()).toBeInTheDocument();

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 2,50 €");
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
    });

    it("no longer reads « Annuler la vente » nor « Vente enregistrée » after a reload", async () => {
      await aSaleOfTwoLemonadesInCash();
      expect(cancelSaleButton()).toBeInTheDocument();

      await reloadThePage();

      await waitForTotal("Total : 0,00 €");
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
      expect(querySaleRecorded()).not.toBeInTheDocument();
    });

    it("reads « Cette commande était déjà encaissée : la vente est enregistrée. » without « Annuler la vente » when the order was found already paid", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(sales.answerLostOnce());
      await user.click(cashButton());
      await findOrderAlert();
      const reloaded = await reloadThePage();
      await waitForTotal("Total : 4,00 €");

      await reloaded.user.click(cardButton());
      await reloaded.user.click(paymentAcceptedButton());

      expect(
        await screen.findByText(SALE_ALREADY_RECORDED_NOTICE),
      ).toBeInTheDocument();
      await waitForTotal("Total : 0,00 €");
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
    });
  });

  describe("a sale is cancelled only once the volunteer confirms", () => {
    it("opens a dialog named « Annuler la vente de 4,00 € en espèces ? » with « Annuler la vente » and « Garder la vente »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();

      await user.click(cancelSaleButton());

      expect(
        await findCancelDialog(CANCEL_4_EUROS_IN_CASH),
      ).toBeInTheDocument();
      expect(confirmCancellationButton()).toBeEnabled();
      expect(keepSaleButton()).toBeEnabled();
    });

    it("sends no cancellation when the volunteer is asked", async () => {
      const { user, sales } = await aSaleOfTwoLemonadesInCash();

      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      expect(cancellationsSent()).toEqual([]);
      expect(sales.cancelled()).toEqual([]);
    });

    it("asks « Annuler la vente de 2,50 € par carte ? » for a sale of 1 « Crêpe » paid by card", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      await payByCard(user);

      await user.click(cancelSaleButton());

      expect(
        await findCancelDialog("Annuler la vente de 2,50 € par carte ?"),
      ).toBeInTheDocument();
    });

    it("puts the focus on « Garder la vente »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();

      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      await waitFor(() => expect(keepSaleButton()).toHaveFocus());
    });

    it("closes the dialog, sends no cancellation and still reads « Vente enregistrée » with « Annuler la vente » when the volunteer keeps the sale", async () => {
      const { user, sales } = await aSaleOfTwoLemonadesInCash();
      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      await user.click(keepSaleButton());

      await waitForCancelDialogToClose();
      expect(querySaleRecorded()).toBeInTheDocument();
      expect(cancelSaleButton()).toBeEnabled();
      expect(cancellationsSent()).toEqual([]);
      expect(sales.cancelled()).toEqual([]);
    });

    it("puts the focus back on « Annuler la vente » of the order bar when the volunteer keeps the sale", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      await user.click(keepSaleButton());

      await waitForCancelDialogToClose();
      await waitFor(() => expect(cancelSaleButton()).toHaveFocus());
    });

    it("keeps the sale when « Escape » is pressed", async () => {
      const { user, sales } = await aSaleOfTwoLemonadesInCash();
      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      await user.keyboard("{Escape}");

      await waitForCancelDialogToClose();
      expect(querySaleRecorded()).toBeInTheDocument();
      expect(cancelSaleButton()).toBeEnabled();
      expect(cancellationsSent()).toEqual([]);
      expect(sales.cancelled()).toEqual([]);
    });
  });

  describe("a cancelled sale stays recorded, as cancelled", () => {
    it("sends DELETE to the cancelASale link of the sale, without body, with the volunteer session, and the sale of 4,00 € in cash is recorded as cancelled", async () => {
      const { user, sales } = await aSaleOfTwoLemonadesInCash();

      await cancelAndConfirm(user);

      await findSaleCancelled(GIVE_BACK_4_EUROS);
      const [sale] = await salesSentTo(cashPath);
      const cancellations = requestsTo(
        "DELETE",
        cancelASalePath(VILLAGE_FAIR_ID, sale.saleId),
      );
      expect(cancellations).toHaveLength(1);
      expect(cancellations[0].headers.get("Authorization")).toBe(
        `Bearer ${VOLUNTEER_TOKEN}`,
      );
      expect(await cancellations[0].clone().text()).toBe("");
      expect(sales.cancelled()).toEqual([
        {
          id: sale.saleId,
          totalCents: 400,
          paymentMethod: "CASH",
          quantities: { [LEMONADE_ID]: 2 },
          cups: 0,
        },
      ]);
    });

    it("follows the cancelASale link of the sale, wherever it leads and with its method", async () => {
      const elsewhere = (saleId: string) =>
        `/api/v2/stalls/village-fair/receipts/${saleId}/voided`;
      const { user, sales } = await openTheCashRegister({
        kept: twoLemonades,
        cancelASaleLink: (saleId) => ({
          href: elsewhere(saleId),
          method: "POST",
        }),
      });
      await waitForTotal("Total : 4,00 €");
      await payInCash(user);

      await cancelAndConfirm(user);

      await findSaleCancelled(GIVE_BACK_4_EUROS);
      const [sale] = await salesSentTo(cashPath);
      expect(requestsTo("POST", elsewhere(sale.saleId))).toHaveLength(1);
      expect(cancellationsSent()).toEqual([]);
      expect(sales.cancelled()).toHaveLength(1);
    });
  });

  describe("once the sale is cancelled, the volunteer reads what to give back", () => {
    it.each([
      [
        "in cash",
        aSaleOfTwoLemonadesInCash,
        CANCEL_4_EUROS_IN_CASH,
        GIVE_BACK_4_EUROS,
      ],
      [
        "by card",
        aSaleOfTwoLemonadesByCard,
        CANCEL_4_EUROS_BY_CARD,
        REFUND_4_EUROS,
      ],
    ])(
      "closes the dialog and reads what to give back as a status of the order bar for a sale paid %s",
      async (_, aSale, question, reminder) => {
        const { user } = await aSale();

        await cancelAndConfirm(user, question);

        expect(await findSaleCancelled(reminder)).toBeInTheDocument();
        expect(queryCancelDialog()).not.toBeInTheDocument();
        expect(within(orderBar()).queryByRole("alert")).not.toBeInTheDocument();
      },
    );

    it("reads the amount and the payment method of the cancellation answer, not ones worked out by the screen", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(
        cancellationAnsweredOnce({ totalCents: 1234, paymentMethod: "CARD" }),
      );

      await cancelAndConfirm(user);

      expect(
        await findSaleCancelled(
          "Vente annulée. Si le client a payé, remboursez 12,34 € sur le terminal de paiement.",
        ),
      ).toBeInTheDocument();
    });

    it("no longer reads what to give back once « Crêpe » is added to the order", async () => {
      const { user } = await aCancelledSaleOfTwoLemonadesInCash();

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 6,50 €");
      expect(querySaleCancelled()).not.toBeInTheDocument();
    });

    it("no longer reads what to give back once the order is cleared", async () => {
      const { user } = await aCancelledSaleOfTwoLemonadesInCash();

      await user.click(clearOrderButton());
      await user.click(
        within(orderBar()).getByRole("button", { name: "Vider" }),
      );

      await waitForTotal("Total : 0,00 €");
      expect(querySaleCancelled()).not.toBeInTheDocument();
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
    });

    it("reads what to give back again when the card step of the order that came back is cancelled", async () => {
      const { user } = await aCancelledSaleOfTwoLemonadesInCash();
      await user.click(cardButton());

      await user.click(
        within(cardStep("4,00 €")).getByRole("button", { name: "Annuler" }),
      );

      expect(
        await findSaleCancelled(GIVE_BACK_4_EUROS),
      ).toBeInTheDocument();
      await waitForTotal("Total : 4,00 €");
    });

    it("no longer reads « Annuler la vente » nor « Vente enregistrée » once the sale is cancelled", async () => {
      await aCancelledSaleOfTwoLemonadesInCash();

      await waitForCancelDialogToClose();
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
      expect(querySaleRecorded()).not.toBeInTheDocument();
    });

    it("puts the focus on the heading « Carte » once the sale is cancelled", async () => {
      await aCancelledSaleOfTwoLemonadesInCash();

      await waitForCancelDialogToClose();
      await waitFor(() =>
        expect(
          screen.getByRole("heading", { level: 2, name: "Carte" }),
        ).toHaveFocus(),
      );
    });
  });

  describe("the order of the cancelled sale comes back, to be corrected and paid again", () => {
    it("holds 2 « Lemonade 25 cl » and 2 cups again, sent to takeAnOrder, for « Total : 6,00 € » as the API totals it, with « Espèces » and « Carte »", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");
      await payInCash(user);

      await cancelAndConfirm(user, "Annuler la vente de 6,00 € en espèces ?");

      await waitForTotal("Total : 6,00 €");
      expect(await lastOrderSent()).toEqual({
        quantities: { [LEMONADE_ID]: 2 },
        cups: 2,
      });
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
      expect(within(cupsLine()).getByText("2")).toBeInTheDocument();
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
    });

    it("keeps the order that came back on the phone, without sale id", async () => {
      await aCancelledSaleOfTwoLemonadesInCash();

      expect(keptOnThePhone(VILLAGE_FAIR_ID)).toStrictEqual({
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      });
    });

    it("opens on the order that came back, without what to give back, after a reload", async () => {
      await aCancelledSaleOfTwoLemonadesInCash();

      await reloadThePage();

      await waitForTotal("Total : 4,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
      expect(querySaleCancelled()).not.toBeInTheDocument();
    });

    it("pays the order that came back by card under another sale id: one cancelled sale of 4,00 € in cash and one sale of 4,00 € by card", async () => {
      const { user, sales } = await aCancelledSaleOfTwoLemonadesInCash();

      await payByCard(user);

      const [inCash] = await salesSentTo(cashPath);
      const [byCard] = await salesSentTo(cardPath);
      expect(byCard.saleId).not.toBe(inCash.saleId);
      const cancelledSale = {
        id: inCash.saleId,
        totalCents: 400,
        paymentMethod: "CASH",
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      };
      expect(sales.recorded()).toEqual([
        cancelledSale,
        {
          id: byCard.saleId,
          totalCents: 400,
          paymentMethod: "CARD",
          quantities: { [LEMONADE_ID]: 2 },
          cups: 0,
        },
      ]);
      expect(sales.cancelled()).toEqual([cancelledSale]);
    });

    it("reads « Vente enregistrée » with « Annuler la vente » again, without what to give back, once the order that came back is paid", async () => {
      const { user } = await aCancelledSaleOfTwoLemonadesInCash();

      await payByCard(user);

      expect(querySaleRecorded()).toBeInTheDocument();
      expect(cancelSaleButton()).toBeEnabled();
      expect(querySaleCancelled()).not.toBeInTheDocument();
    });

    it("pays the order that came back in cash under another sale id: one cancelled sale and one sale of 4,00 € in cash", async () => {
      const { user, sales } = await aCancelledSaleOfTwoLemonadesInCash();

      await payInCash(user);

      const [first, again] = await salesSentTo(cashPath);
      expect(again).toEqual({
        saleId: expect.any(String),
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      });
      expect(again.saleId).not.toBe(first.saleId);
      expect(sales.recorded().map((sale) => sale.id)).toEqual([
        first.saleId,
        again.saleId,
      ]);
      expect(sales.cancelled().map((sale) => sale.id)).toEqual([first.saleId]);
    });
  });

  describe("while the sale is being cancelled", () => {
    it("reads « Annulation… » instead of « Annuler la vente », with « Garder la vente » inactive", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationPending());

      await cancelAndConfirm(user);

      expect(await findCancellingButton()).toBeDisabled();
      expect(queryConfirmCancellationButton()).not.toBeInTheDocument();
      expect(keepSaleButton()).toBeDisabled();
    });

    it("sends one cancellation when « Annuler la vente » is tapped twice in a row", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationPending());
      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      await user.dblClick(confirmCancellationButton());

      await findCancellingButton();
      expect(cancellationsSent()).toHaveLength(1);
    });

    it("still asks « Annuler la vente de 4,00 € en espèces ? » when « Escape » is pressed during « Annulation… »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationPending());
      await cancelAndConfirm(user);
      await findCancellingButton();

      await user.keyboard("{Escape}");

      // A dialog that closes fades out first: give it the time to, so that finding it proves it stayed.
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(
        await findCancelDialog(CANCEL_4_EUROS_IN_CASH),
      ).toBeInTheDocument();
      expect(await findCancellingButton()).toBeDisabled();
    });
  });

  describe("when the server cannot be reached while cancelling", () => {
    it.each([
      ["the server fails", () => cancellationFailsOnce("serverError")],
      [
        "the server cannot be reached",
        () => cancellationFailsOnce("networkError"),
      ],
    ])(
      "reads « Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez. » as an alert of the dialog, which still asks, with both buttons active, when %s",
      async (_, failure) => {
        const { user } = await aSaleOfTwoLemonadesInCash();
        server.use(failure());

        await cancelAndConfirm(user);

        expect(await findDialogAlert()).toHaveTextContent(
          SALE_MAYBE_NOT_CANCELLED,
        );
        expect(
          await findCancelDialog(CANCEL_4_EUROS_IN_CASH),
        ).toBeInTheDocument();
        expect(confirmCancellationButton()).toBeEnabled();
        expect(keepSaleButton()).toBeEnabled();
      },
    );

    it("puts the focus on « Garder la vente » when the server cannot be reached", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationFailsOnce("networkError"));

      await cancelAndConfirm(user);

      await findDialogAlert();
      await waitFor(() => expect(keepSaleButton()).toHaveFocus());
    });

    it("keeps the sale, with « Annuler la vente » still offered, when the volunteer taps « Garder la vente » after the alert", async () => {
      const { user, sales } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationFailsOnce("networkError"));
      await cancelAndConfirm(user);
      await findDialogAlert();

      await user.click(keepSaleButton());

      await waitForCancelDialogToClose();
      expect(querySaleRecorded()).toBeInTheDocument();
      expect(cancelSaleButton()).toBeEnabled();
      expect(cancellationsSent()).toHaveLength(1);
      expect(sales.cancelled()).toEqual([]);
    });
  });

  describe("a sale already cancelled is not cancelled again", () => {
    it("closes the dialog and reads « Cette vente est déjà annulée. » instead of « Vente enregistrée », without « Annuler la vente », when the sale was cancelled meanwhile", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationRefusedOnce("SALE_ALREADY_CANCELLED"));

      await cancelAndConfirm(user);

      expect(await findOrderAlert()).toHaveTextContent(SALE_ALREADY_CANCELLED);
      expect(queryCancelDialog()).not.toBeInTheDocument();
      expect(querySaleRecorded()).not.toBeInTheDocument();
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
      expect(querySaleCancelled()).not.toBeInTheDocument();
    });

    it("puts the focus on the heading « Carte » once the sale is found already cancelled", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationRefusedOnce("SALE_ALREADY_CANCELLED"));

      await cancelAndConfirm(user);

      await findOrderAlert();
      await waitFor(() =>
        expect(
          screen.getByRole("heading", { level: 2, name: "Carte" }),
        ).toHaveFocus(),
      );
    });

    it("reads « Cette vente est déjà annulée. » when the first answer was lost and « Annuler la vente » is tapped again, and the sale is cancelled once", async () => {
      const { user, sales } = await aSaleOfTwoLemonadesInCash();
      server.use(sales.cancellationAnswerLostOnce());
      await cancelAndConfirm(user);
      expect(await findDialogAlert()).toHaveTextContent(
        SALE_MAYBE_NOT_CANCELLED,
      );

      await user.click(confirmCancellationButton());

      expect(await findOrderAlert()).toHaveTextContent(SALE_ALREADY_CANCELLED);
      await waitForCancelDialogToClose();
      const [sale] = await salesSentTo(cashPath);
      expect(
        requestsTo("DELETE", cancelASalePath(VILLAGE_FAIR_ID, sale.saleId)),
      ).toHaveLength(2);
      expect(sales.cancelled().map((cancelled) => cancelled.id)).toEqual([
        sale.saleId,
      ]);
    });
  });

  describe("when the volunteer session is refused while cancelling", () => {
    it("asks for the code again with « Votre accès a expiré, saisissez à nouveau le code. »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationSessionRefusedOnce());

      await cancelAndConfirm(user);

      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          "Votre accès a expiré, saisissez à nouveau le code.",
        ),
      );
      expect(
        screen.getByRole("textbox", { name: "Code d'accès" }),
      ).toBeInTheDocument();
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBeUndefined();
    });

    it("opens on an empty order, without « Annuler la vente » nor « Vente enregistrée », once the code is typed again", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationSessionRefusedOnce());
      await cancelAndConfirm(user);
      await screen.findByText(
        "Votre accès a expiré, saisissez à nouveau le code.",
      );

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
      expect(querySaleRecorded()).not.toBeInTheDocument();
    });
  });

  describe("when the sale is not found while cancelling", () => {
    it("closes the dialog and reads « Vente introuvable : elle n'est pas annulée. » instead of « Vente enregistrée », without « Annuler la vente »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationRefusedOnce("SALE_NOT_FOUND"));

      await cancelAndConfirm(user);

      expect(await findOrderAlert()).toHaveTextContent(SALE_NOT_FOUND_NOTICE);
      expect(queryCancelDialog()).not.toBeInTheDocument();
      expect(querySaleRecorded()).not.toBeInTheDocument();
      expect(queryCancelSaleButton()).not.toBeInTheDocument();
    });

    it("leaves the order empty for « Total : 0,00 € »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationRefusedOnce("SALE_NOT_FOUND"));

      await cancelAndConfirm(user);

      await findOrderAlert();
      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });

    it("puts the focus on the heading « Carte »", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();
      server.use(cancellationRefusedOnce("SALE_NOT_FOUND"));

      await cancelAndConfirm(user);

      await findOrderAlert();
      await waitFor(() =>
        expect(
          screen.getByRole("heading", { level: 2, name: "Carte" }),
        ).toHaveFocus(),
      );
    });
  });

  describe("touch targets", () => {
    it("gives « Annuler la vente » of the order bar a 56 px touch target", async () => {
      await aSaleOfTwoLemonadesInCash();

      expect(cancelSaleButton()).toHaveStyle({ minHeight: "56px" });
    });

    it("gives « Annuler la vente » and « Garder la vente » of the dialog a 56 px touch target", async () => {
      const { user } = await aSaleOfTwoLemonadesInCash();

      await startCancelling(user, CANCEL_4_EUROS_IN_CASH);

      expect(confirmCancellationButton()).toHaveStyle({ minHeight: "56px" });
      expect(keepSaleButton()).toHaveStyle({ minHeight: "56px" });
    });
  });
});
