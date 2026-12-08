import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { openTheCashRegister } from "../test/openTheCashRegister";
import { renderAppAt } from "../test/renderApp";
import { lastRequestTo, requestsTo, server } from "../test/server";
import {
  cardOnly,
  cashOnly,
  CREPE_ID,
  keepSaleOnThePhone,
  keptOnThePhone,
  keptOrderOnThePhone,
  LEMONADE_ID,
  orderAnsweredLate,
  orderFailsOnce,
  orderPending,
  payAnOrderByCardPath,
  payAnOrderInCashPath,
  saleFailsOnce,
  salePending,
  saleRefusedOnce,
  saleSessionRefusedOnce,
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
  cardButton,
  cardStep,
  cashButton,
  clearOrderButton,
  cupsLine,
  enterWith,
  findCashRegisterTitle,
  findOrderAlert,
  findRetryButton,
  findSaleRecorded,
  menuLine,
  orderBar,
  orderBarButtons,
  paymentAcceptedButton,
  queryCardButton,
  queryCardStep,
  queryCashButton,
  querySaleRecorded,
  recordingButton,
  removeButton,
  retryButton,
  textsOf,
  total,
  waitForTotal,
} from "../test/volunteerScreens";

const villageFairPage = volunteerCashRegisterPage(VILLAGE_FAIR_ID);
const orderPath = takeAnOrderPath(VILLAGE_FAIR_ID);
const cashPath = payAnOrderInCashPath(VILLAGE_FAIR_ID);
const cardPath = payAnOrderByCardPath(VILLAGE_FAIR_ID);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const SALE_MAYBE_NOT_RECORDED =
  "Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez.";
const SALE_NOT_RECORDED =
  "Cette vente n'a pas pu être enregistrée. Encaissez à nouveau.";
const STALE_ORDER = "Cette commande n'était plus valable : elle a été vidée.";

const oneCrepe: KeptOrder = { quantities: { [CREPE_ID]: 1 }, cups: 0 };
const twoLemonades: KeptOrder = { quantities: { [LEMONADE_ID]: 2 }, cups: 0 };
const twoLemonadesOneCrepeAndTwoCups: KeptOrder = {
  quantities: { [LEMONADE_ID]: 2, [CREPE_ID]: 1 },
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

async function lastOrderSent(): Promise<unknown> {
  return lastRequestTo("POST", orderPath).clone().json();
}

function cancelCardButton(amount: string) {
  return within(cardStep(amount)).getByRole("button", { name: "Annuler" });
}

// As a volunteer who closes the tab and comes back to the cash register.
async function reloadThePage() {
  cleanup();
  const rendered = renderAppAt(villageFairPage);
  await findCashRegisterTitle("Village fair");
  return rendered;
}

describe("Pay an order", () => {
  describe("paying records the order as a sale", () => {
    it("sends the sale id, 2 « Lemonade 25 cl », 1 « Crêpe » and 2 cups to the cash link, with the volunteer session, when « Espèces » is tapped", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesOneCrepeAndTwoCups,
      });
      await waitForTotal("Total : 8,50 €");

      await user.click(cashButton());

      await findSaleRecorded();
      const request = lastRequestTo("POST", cashPath);
      expect(request.headers.get("Authorization")).toBe(
        `Bearer ${VOLUNTEER_TOKEN}`,
      );
      expect(await request.clone().json()).toEqual({
        saleId: expect.any(String),
        quantities: { [LEMONADE_ID]: 2, [CREPE_ID]: 1 },
        cups: 2,
      });
      expect(requestsTo("POST", cardPath)).toEqual([]);
    });

    it("sends the sale id and 1 « Crêpe » to the card link once « Paiement accepté » is tapped", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());
      await user.click(paymentAcceptedButton());

      await findSaleRecorded();
      expect(await salesSentTo(cardPath)).toEqual([
        {
          saleId: expect.any(String),
          quantities: { [CREPE_ID]: 1 },
          cups: 0,
        },
      ]);
      expect(requestsTo("POST", cashPath)).toEqual([]);
    });

    it("draws a UUID as sale id", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cashButton());

      await findSaleRecorded();
      const [sale] = await salesSentTo(cashPath);
      expect(sale.saleId).toMatch(UUID);
    });

    it("follows the payAnOrderInCash link of the priced order, wherever it leads", async () => {
      const elsewhere = "/api/v2/stalls/village-fair/coins-and-notes";
      const { user } = await openTheCashRegister({
        kept: oneCrepe,
        payments: {
          payAnOrderInCash: { href: elsewhere, method: "POST" },
          payAnOrderByCard: { href: cardPath, method: "POST" },
        },
      });
      await waitForTotal("Total : 2,50 €");

      await user.click(cashButton());

      await findSaleRecorded();
      expect(await salesSentTo(elsewhere)).toEqual([
        {
          saleId: expect.any(String),
          quantities: { [CREPE_ID]: 1 },
          cups: 0,
        },
      ]);
      expect(requestsTo("POST", cashPath)).toEqual([]);
    });

    it("follows the payAnOrderByCard link of the priced order, wherever it leads", async () => {
      const elsewhere = "/api/v2/stalls/village-fair/terminal-receipts";
      const { user } = await openTheCashRegister({
        kept: oneCrepe,
        payments: {
          payAnOrderInCash: { href: cashPath, method: "POST" },
          payAnOrderByCard: { href: elsewhere, method: "POST" },
        },
      });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());
      await user.click(paymentAcceptedButton());

      await findSaleRecorded();
      expect(await salesSentTo(elsewhere)).toEqual([
        {
          saleId: expect.any(String),
          quantities: { [CREPE_ID]: 1 },
          cups: 0,
        },
      ]);
      expect(requestsTo("POST", cardPath)).toEqual([]);
    });

    it("sends 1 cup without any item when « Espèces » is tapped", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: {}, cups: 1 },
      });
      await waitForTotal("Total : 1,00 €");

      await user.click(cashButton());

      await findSaleRecorded();
      expect(await salesSentTo(cashPath)).toEqual([
        { saleId: expect.any(String), quantities: {}, cups: 1 },
      ]);
    });

    it("offers « Espèces » and « Carte » for 1 cup without any item", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("un gobelet"));

      await waitForTotal("Total : 1,00 €");
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
    });
  });

  describe("an empty order cannot be paid", () => {
    it("shows « Espèces » and « Carte » once « Crêpe » is added to an empty order", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 2,50 €");
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
    });

    it("shows neither « Espèces » nor « Carte » once the only « Crêpe » is taken off", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      expect(cashButton()).toBeInTheDocument();

      await user.click(removeButton("Crêpe"));

      await waitForTotal("Total : 0,00 €");
      expect(queryCashButton()).not.toBeInTheDocument();
      expect(queryCardButton()).not.toBeInTheDocument();
    });

    it("shows neither « Espèces » nor « Carte » when the cash register opens on an empty order", async () => {
      await openTheCashRegister();

      await waitForTotal("Total : 0,00 €");
      expect(queryCashButton()).not.toBeInTheDocument();
      expect(queryCardButton()).not.toBeInTheDocument();
    });

    it("shows neither « Espèces » nor « Carte » when the priced order gives no payment link", async () => {
      await openTheCashRegister({ kept: oneCrepe, payments: {} });

      await waitForTotal("Total : 2,50 €");
      expect(queryCashButton()).not.toBeInTheDocument();
      expect(queryCardButton()).not.toBeInTheDocument();
      expect(clearOrderButton()).toBeEnabled();
    });

    it("shows only « Espèces » when the priced order gives no payAnOrderByCard link", async () => {
      await openTheCashRegister({ kept: oneCrepe, payments: cashOnly() });

      await waitForTotal("Total : 2,50 €");
      expect(cashButton()).toBeEnabled();
      expect(queryCardButton()).not.toBeInTheDocument();
    });

    it("shows only « Carte » when the priced order gives no payAnOrderInCash link", async () => {
      await openTheCashRegister({ kept: oneCrepe, payments: cardOnly() });

      await waitForTotal("Total : 2,50 €");
      expect(cardButton()).toBeEnabled();
      expect(queryCashButton()).not.toBeInTheDocument();
    });

    it("empties the order with « Cette commande n'était plus valable : elle a été vidée. » when the API answers NOTHING_TO_PAY", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      server.use(saleRefusedOnce("NOTHING_TO_PAY"));

      await user.click(cashButton());

      expect(await screen.findByText(STALE_ORDER)).toBeInTheDocument();
      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
    });
  });

  describe("a card payment is recorded only once the volunteer confirms the terminal accepted it", () => {
    it("reads « Saisissez 8,50 € sur le terminal de paiement » with « Paiement accepté » and « Annuler », and nothing else in the order bar", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesOneCrepeAndTwoCups,
      });
      await waitForTotal("Total : 8,50 €");

      await user.click(cardButton());

      expect(cardStep("8,50 €")).toBeInTheDocument();
      expect(orderBarButtons()).toEqual(["Paiement accepté", "Annuler"]);
      expect(
        within(cardStep("8,50 €")).getByRole("button", {
          name: "Paiement accepté",
        }),
      ).toBeEnabled();
      expect(cancelCardButton("8,50 €")).toBeEnabled();
    });

    it("sends no sale when « Carte » is tapped", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());

      expect(cardStep("2,50 €")).toBeInTheDocument();
      expect(requestsTo("POST", cardPath)).toEqual([]);
      expect(requestsTo("POST", cashPath)).toEqual([]);
    });

    it("puts the focus on « Annuler » of the card step", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());

      await waitFor(() => expect(cancelCardButton("2,50 €")).toHaveFocus());
    });

    it("makes « Ajouter » and « Retirer » inactive during the card step", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [CREPE_ID]: 1 }, cups: 1 },
      });
      await waitForTotal("Total : 3,50 €");

      await user.click(cardButton());

      expect(cardStep("3,50 €")).toBeInTheDocument();
      expect(addButton("Crêpe")).toBeDisabled();
      expect(removeButton("Crêpe")).toBeDisabled();
      expect(addButton("Lemonade 25 cl")).toBeDisabled();
      expect(addButton("un gobelet")).toBeDisabled();
      expect(removeButton("un gobelet")).toBeDisabled();
    });

    it("reads « Vente enregistrée » once « Paiement accepté » is tapped", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesOneCrepeAndTwoCups,
      });
      await waitForTotal("Total : 8,50 €");

      await user.click(cardButton());
      await user.click(paymentAcceptedButton());

      expect(await findSaleRecorded()).toBeInTheDocument();
      expect(queryCardStep()).not.toBeInTheDocument();
    });

    it("sends no sale and still holds 1 « Crêpe » for « Total : 2,50 € » when the volunteer cancels", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());
      await user.click(cancelCardButton("2,50 €"));

      expect(queryCardStep()).not.toBeInTheDocument();
      expect(total()).toHaveTextContent("Total : 2,50 €");
      expect(textsOf(menuLine("Crêpe"))).toEqual([
        "Crêpe",
        "2,50 €",
        "1",
        "2,50 €",
      ]);
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
      expect(addButton("Crêpe")).toBeEnabled();
      expect(requestsTo("POST", cardPath)).toEqual([]);
      expect(requestsTo("POST", cashPath)).toEqual([]);
    });

    it("puts the focus back on « Carte » when the volunteer cancels", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());
      await user.click(cancelCardButton("2,50 €"));

      await waitFor(() => expect(cardButton()).toHaveFocus());
    });
  });

  describe("once paid, the cash register starts a new order", () => {
    const twoLemonadesAndTwoCups: KeptOrder = {
      quantities: { [LEMONADE_ID]: 2 },
      cups: 2,
    };

    it("reads « Vente enregistrée » in the order bar, « Commande vide » and « Total : 0,00 € » as the API totals it", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(cashButton());

      expect(await findSaleRecorded()).toBeInTheDocument();
      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("shows every item and the cups back at 0, without payment buttons", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(cashButton());

      await findSaleRecorded();
      await waitForTotal("Total : 0,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "0",
      ]);
      expect(within(cupsLine()).getByText("0")).toBeInTheDocument();
      expect(queryCashButton()).not.toBeInTheDocument();
      expect(queryCardButton()).not.toBeInTheDocument();
    });

    it("opens on an empty order after a reload", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");
      await user.click(cashButton());
      await findSaleRecorded();

      await reloadThePage();

      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
      expect(querySaleRecorded()).not.toBeInTheDocument();
    });

    it("puts the focus on the heading « Carte » after the sale", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(cashButton());

      await findSaleRecorded();
      await waitFor(() =>
        expect(
          screen.getByRole("heading", { level: 2, name: "Carte" }),
        ).toHaveFocus(),
      );
    });

    it("no longer reads « Vente enregistrée » once « Crêpe » is added to the next order", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");
      await user.click(cashButton());
      await findSaleRecorded();

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 2,50 €");
      expect(querySaleRecorded()).not.toBeInTheDocument();
    });

    it("pays the next order with another sale id", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      await user.click(cashButton());
      await findSaleRecorded();
      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Lemonade 25 cl"));
      await waitForTotal("Total : 4,00 €");

      await user.click(cashButton());

      await waitFor(() => expect(requestsTo("POST", cashPath)).toHaveLength(2));
      const [first, next] = await salesSentTo(cashPath);
      expect(next.saleId).toMatch(UUID);
      expect(next.saleId).not.toBe(first.saleId);
    });
  });

  describe("while the sale is being recorded", () => {
    it("reads « Enregistrement… » instead of « Espèces », with « Carte » and « Vider la commande » inactive", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(salePending());

      await user.click(cashButton());

      expect(await recordingButton()).toBeDisabled();
      expect(queryCashButton()).not.toBeInTheDocument();
      expect(cardButton()).toBeDisabled();
      expect(clearOrderButton()).toBeDisabled();
      expect(total()).toHaveTextContent("Total : 4,00 €");
    });

    it("makes « Ajouter » and « Retirer » inactive", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 2 }, cups: 1 },
      });
      await waitForTotal("Total : 5,00 €");
      server.use(salePending());

      await user.click(cashButton());

      await recordingButton();
      expect(addButton("Lemonade 25 cl")).toBeDisabled();
      expect(removeButton("Lemonade 25 cl")).toBeDisabled();
      expect(addButton("Crêpe")).toBeDisabled();
      expect(addButton("un gobelet")).toBeDisabled();
      expect(removeButton("un gobelet")).toBeDisabled();
    });

    it("sends one sale when « Espèces » is tapped twice in a row", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(salePending());

      await user.dblClick(cashButton());

      await recordingButton();
      expect(requestsTo("POST", cashPath)).toHaveLength(1);
    });

    it("reads « Enregistrement… » instead of « Paiement accepté », with « Annuler » inactive, for a card payment", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      server.use(salePending(cardPath));
      await user.click(cardButton());

      await user.click(paymentAcceptedButton());

      expect(
        await within(cardStep("2,50 €")).findByRole("button", {
          name: "Enregistrement…",
        }),
      ).toBeDisabled();
      expect(cancelCardButton("2,50 €")).toBeDisabled();
      expect(orderBarButtons()).toEqual(["Enregistrement…", "Annuler"]);
    });

    it("reads « Enregistrement… » instead of « Réessayer » when the sale is sent again", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());
      await findOrderAlert();
      server.use(salePending());

      await user.click(retryButton());

      expect(await recordingButton()).toBeDisabled();
      expect(
        within(orderBar()).queryByRole("button", { name: "Réessayer" }),
      ).not.toBeInTheDocument();
      expect(clearOrderButton()).toBeDisabled();
      expect(addButton("Lemonade 25 cl")).toBeDisabled();
    });
  });

  describe("while the total is computed", () => {
    it("shows « Espèces » and « Carte » inactive during « Calcul… »", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      server.use(orderPending());

      await user.click(addButton("Crêpe"));

      await waitFor(() => expect(total()).toHaveAttribute("aria-busy", "true"));
      expect(cashButton()).toBeDisabled();
      expect(cardButton()).toBeDisabled();
    });

    it("shows « Espèces » and « Carte » active again with the new total", async () => {
      const lateAnswer = orderAnsweredLate(() => true);
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      server.use(lateAnswer.handler);
      await user.click(addButton("Crêpe"));
      await waitFor(() => expect(cashButton()).toBeDisabled());

      await lateAnswer.release();

      await waitForTotal("Total : 5,00 €");
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
    });

    it("shows neither « Espèces » nor « Carte », and one « Réessayer », while the total reads « — »", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      expect(cashButton()).toBeInTheDocument();
      server.use(orderFailsOnce("networkError"));

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : —");
      expect(queryCashButton()).not.toBeInTheDocument();
      expect(queryCardButton()).not.toBeInTheDocument();
      expect(orderBarButtons()).toEqual(["Réessayer", "Vider la commande"]);
    });
  });

  describe("clearing an order that can be paid", () => {
    it("asks « Vider la commande ? » in place of « Espèces », « Carte » and « Vider la commande », with a single « Annuler »", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      expect(cashButton()).toBeInTheDocument();

      await user.click(clearOrderButton());

      expect(
        within(orderBar()).getByText("Vider la commande ?"),
      ).toBeInTheDocument();
      expect(orderBarButtons()).toEqual(["Vider", "Annuler"]);
    });

    it("offers « Espèces » and « Carte » again when the volunteer keeps the order", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      expect(cashButton()).toBeInTheDocument();
      await user.click(clearOrderButton());

      await user.click(screen.getByRole("button", { name: "Annuler" }));

      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
      expect(requestsTo("POST", cashPath)).toEqual([]);
    });
  });

  describe("paying the same order twice records one sale", () => {
    it.each([
      ["the server fails", () => saleFailsOnce("serverError")],
      ["the server cannot be reached", () => saleFailsOnce("networkError")],
      ["the stand is no longer open", () => saleRefusedOnce("EVENT_NOT_OPEN")],
    ])(
      "reads « Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez. » and still holds 2 « Lemonade 25 cl » for « Total : 4,00 € » when %s",
      async (_, failure) => {
        const { user } = await openTheCashRegister({ kept: twoLemonades });
        await waitForTotal("Total : 4,00 €");
        server.use(failure());

        await user.click(cashButton());

        expect(await findOrderAlert()).toHaveTextContent(
          SALE_MAYBE_NOT_RECORDED,
        );
        expect(total()).toHaveTextContent("Total : 4,00 €");
        expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
          "Lemonade 25 cl",
          "2,00 €",
          "2",
          "4,00 €",
        ]);
      },
    );

    it("offers « Réessayer », with the focus, instead of « Espèces » and « Carte » when the server cannot be reached", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));

      await user.click(cashButton());

      await findOrderAlert();
      expect(orderBarButtons()).toEqual(["Réessayer", "Vider la commande"]);
      await waitFor(() => expect(retryButton()).toHaveFocus());
    });

    it("keeps « Ajouter », « Retirer » and « Vider la commande » usable when the server cannot be reached", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));

      await user.click(cashButton());

      await findOrderAlert();
      expect(addButton("Lemonade 25 cl")).toBeEnabled();
      expect(removeButton("Lemonade 25 cl")).toBeEnabled();
      expect(clearOrderButton()).toBeEnabled();
    });

    it("sends the same sale id and order to the same link with « Réessayer »", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());

      await user.click(await findRetryButton());

      await findSaleRecorded();
      const [first, replay] = await salesSentTo(cashPath);
      expect(first.saleId).toMatch(UUID);
      expect(replay).toEqual({
        saleId: first.saleId,
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      });
      expect(requestsTo("POST", cardPath)).toEqual([]);
    });

    it("records one sale of 4,00 € and reads « Vente enregistrée » when the first answer was lost and the volunteer retries", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(sales.answerLostOnce());
      await user.click(cashButton());
      expect(await findOrderAlert()).toHaveTextContent(SALE_MAYBE_NOT_RECORDED);

      await user.click(retryButton());

      expect(await findSaleRecorded()).toBeInTheDocument();
      expect(within(orderBar()).queryByRole("alert")).not.toBeInTheDocument();
      const [first] = await salesSentTo(cashPath);
      expect(sales.recorded()).toEqual([
        {
          id: first.saleId,
          totalCents: 400,
          paymentMethod: "CASH",
          quantities: { [LEMONADE_ID]: 2 },
          cups: 0,
        },
      ]);
    });

    it("replays a card payment with « Réessayer », without the card step", async () => {
      const { user, sales } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      server.use(sales.answerLostOnce(cardPath, "CARD"));
      await user.click(cardButton());
      await user.click(paymentAcceptedButton());
      expect(await findOrderAlert()).toHaveTextContent(SALE_MAYBE_NOT_RECORDED);
      expect(queryCardStep()).not.toBeInTheDocument();

      await user.click(retryButton());

      await findSaleRecorded();
      const [first, replay] = await salesSentTo(cardPath);
      expect(replay.saleId).toBe(first.saleId);
      expect(requestsTo("POST", cashPath)).toEqual([]);
      expect(sales.recorded()).toEqual([
        {
          id: first.saleId,
          totalCents: 250,
          paymentMethod: "CARD",
          quantities: { [CREPE_ID]: 1 },
          cups: 0,
        },
      ]);
    });

    it("offers « Espèces » and « Carte » again, without the alert, once the order changes instead of being retried", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());
      await findOrderAlert();

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 6,50 €");
      expect(within(orderBar()).queryByRole("alert")).not.toBeInTheDocument();
      expect(orderBarButtons()).toEqual([
        "Espèces",
        "Carte",
        "Vider la commande",
      ]);
    });

    it("pays with another sale id once the order changed instead of being retried", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());
      await findOrderAlert();
      await user.click(addButton("Crêpe"));
      await waitForTotal("Total : 6,50 €");

      await user.click(cashButton());

      await findSaleRecorded();
      const [first, next] = await salesSentTo(cashPath);
      expect(next).toEqual({
        saleId: expect.stringMatching(UUID),
        quantities: { [LEMONADE_ID]: 2, [CREPE_ID]: 1 },
        cups: 0,
      });
      expect(next.saleId).not.toBe(first.saleId);
    });

    it("pays with another sale id once the order was cleared instead of being retried, even for the same items", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());
      await findOrderAlert();
      await user.click(clearOrderButton());
      await user.click(screen.getByRole("button", { name: "Vider" }));
      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).queryByRole("alert")).not.toBeInTheDocument();
      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Lemonade 25 cl"));
      await waitForTotal("Total : 4,00 €");

      await user.click(cashButton());

      await findSaleRecorded();
      const [first, next] = await salesSentTo(cashPath);
      expect(next.saleId).toMatch(UUID);
      expect(next.saleId).not.toBe(first.saleId);
    });

    it("keeps only the sale id with the order on the phone while the sale is not confirmed", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));

      await user.click(cashButton());

      await findOrderAlert();
      const [sent] = await salesSentTo(cashPath);
      expect(keptOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
        sale: { id: sent.saleId },
      });
    });
  });

  describe("the page is reloaded before the answer to a payment", () => {
    it("opens on the order with « Espèces » and « Carte », without alert nor « Réessayer »", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(sales.answerLostOnce());
      await user.click(cashButton());
      await findOrderAlert();

      await reloadThePage();

      await waitForTotal("Total : 4,00 €");
      expect(within(orderBar()).queryByRole("alert")).not.toBeInTheDocument();
      expect(orderBarButtons()).toEqual([
        "Espèces",
        "Carte",
        "Vider la commande",
      ]);
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
    });

    it("replays the same sale id when « Espèces » is tapped again, and records one sale", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(sales.answerLostOnce());
      await user.click(cashButton());
      await findOrderAlert();
      const reloaded = await reloadThePage();
      await waitForTotal("Total : 4,00 €");

      await reloaded.user.click(cashButton());

      await findSaleRecorded();
      const [first, replay] = await salesSentTo(cashPath);
      expect(first.saleId).toMatch(UUID);
      expect(replay.saleId).toBe(first.saleId);
      expect(sales.recorded()).toHaveLength(1);
    });

    it("pays with another sale id when the order changed after the reload", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());
      await findOrderAlert();
      const reloaded = await reloadThePage();
      await waitForTotal("Total : 4,00 €");
      await reloaded.user.click(addButton("Crêpe"));
      await waitForTotal("Total : 6,50 €");

      await reloaded.user.click(cashButton());

      await findSaleRecorded();
      const [first, next] = await salesSentTo(cashPath);
      expect(next.saleId).toMatch(UUID);
      expect(next.saleId).not.toBe(first.saleId);
    });

    it("reads « Cette vente n'a pas pu être enregistrée. Encaissez à nouveau. » when the sale recorded in cash is paid by card after the reload", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(sales.answerLostOnce());
      await user.click(cashButton());
      await findOrderAlert();
      const reloaded = await reloadThePage();
      await waitForTotal("Total : 4,00 €");

      await reloaded.user.click(cardButton());
      await reloaded.user.click(paymentAcceptedButton());

      expect(await findOrderAlert()).toHaveTextContent(SALE_NOT_RECORDED);
      expect(sales.recorded()).toHaveLength(1);
    });

    it("draws a new sale id, and keeps the order, when the kept sale cannot be read", async () => {
      keepSaleOnThePhone(VILLAGE_FAIR_ID, twoLemonades, { id: 42 });
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 4,00 €");

      await user.click(cashButton());

      await findSaleRecorded();
      expect(await salesSentTo(cashPath)).toEqual([
        {
          saleId: expect.stringMatching(UUID),
          quantities: { [LEMONADE_ID]: 2 },
          cups: 0,
        },
      ]);
    });
  });

  describe("when the volunteer session is refused while paying", () => {
    it("asks for the code again with « Votre accès a expiré, saisissez à nouveau le code. »", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleSessionRefusedOnce());

      await user.click(cashButton());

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

    it("brings the order back with « Espèces » and « Carte », without « Réessayer », once the code is typed again", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleSessionRefusedOnce());
      await user.click(cashButton());
      await screen.findByText(
        "Votre accès a expiré, saisissez à nouveau le code.",
      );

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      await waitForTotal("Total : 4,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
      expect(orderBarButtons()).toEqual([
        "Espèces",
        "Carte",
        "Vider la commande",
      ]);
    });

    it("replays the same sale id when « Espèces » is tapped once the code is typed again", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleSessionRefusedOnce());
      await user.click(cashButton());
      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);
      await findCashRegisterTitle("Village fair");
      await waitForTotal("Total : 4,00 €");

      await user.click(cashButton());

      await findSaleRecorded();
      const [refused, replay] = await salesSentTo(cashPath);
      expect(refused.saleId).toMatch(UUID);
      expect(replay.saleId).toBe(refused.saleId);
      expect(sales.recorded()).toHaveLength(1);
    });
  });

  describe("when the event is gone while paying", () => {
    it("asks for the code again with « Cette caisse n'existe pas. »", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleRefusedOnce("EVENT_NOT_FOUND"));

      await user.click(cashButton());

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Cette caisse n'existe pas.",
      );
      expect(
        screen.getByRole("textbox", { name: "Code d'accès" }),
      ).toBeInTheDocument();
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBeUndefined();
    });

    it("forgets the kept order and its sale", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleRefusedOnce("EVENT_NOT_FOUND"));

      await user.click(cashButton());

      await screen.findByText("Cette caisse n'existe pas.");
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });
  });

  describe("an order the API no longer takes when it is paid", () => {
    it.each([
      "MENU_ITEM_NOT_FOUND",
      "INVALID_QUANTITY",
      "INVALID_CUP_COUNT",
      "STAND_LENDS_NO_CUPS",
    ] as const)(
      "empties the order with « Cette commande n'était plus valable : elle a été vidée. » when the API answers %s",
      async (code) => {
        const { user } = await openTheCashRegister({ kept: twoLemonades });
        await waitForTotal("Total : 4,00 €");
        server.use(saleRefusedOnce(code));

        await user.click(cashButton());

        expect(
          (await screen.findByText(STALE_ORDER)).closest('[role="status"]'),
        ).not.toBeNull();
        await waitForTotal("Total : 0,00 €");
        expect(
          within(orderBar()).getByText("Commande vide"),
        ).toBeInTheDocument();
        expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
      },
    );

    it("forgets the order and its sale once emptied", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleRefusedOnce("MENU_ITEM_NOT_FOUND"));

      await user.click(cashButton());

      await screen.findByText(STALE_ORDER);
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });
  });

  describe("a sale id already recorded for another order", () => {
    it("reads « Cette vente n'a pas pu être enregistrée. Encaissez à nouveau. » and still holds 2 « Lemonade 25 cl » for « Total : 4,00 € »", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleRefusedOnce("SALE_ALREADY_RECORDED"));

      await user.click(cashButton());

      expect(await findOrderAlert()).toHaveTextContent(SALE_NOT_RECORDED);
      expect(total()).toHaveTextContent("Total : 4,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
    });

    it("offers « Espèces » and « Carte » again, with the focus on « Espèces »", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleRefusedOnce("SALE_ALREADY_RECORDED"));

      await user.click(cashButton());

      await findOrderAlert();
      expect(orderBarButtons()).toEqual([
        "Espèces",
        "Carte",
        "Vider la commande",
      ]);
      expect(cardButton()).toBeEnabled();
      await waitFor(() => expect(cashButton()).toHaveFocus());
    });

    it("pays the same order with another sale id at the next tap", async () => {
      const { user, sales } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      server.use(saleRefusedOnce("SALE_ALREADY_RECORDED"));
      await user.click(cashButton());
      await findOrderAlert();

      await user.click(cashButton());

      await findSaleRecorded();
      const [refused, next] = await salesSentTo(cashPath);
      expect(next).toEqual({
        saleId: expect.stringMatching(UUID),
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      });
      expect(next.saleId).not.toBe(refused.saleId);
      expect(sales.recorded()).toHaveLength(1);
    });
  });

  describe("touch targets", () => {
    it("gives « Espèces » and « Carte » a 56 px touch target", async () => {
      await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      expect(cashButton()).toHaveStyle({ minHeight: "56px" });
      expect(cardButton()).toHaveStyle({ minHeight: "56px" });
    });

    it("gives « Paiement accepté » and « Annuler » of the card step a 56 px touch target", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");

      await user.click(cardButton());

      expect(paymentAcceptedButton()).toHaveStyle({ minHeight: "56px" });
      expect(cancelCardButton("2,50 €")).toHaveStyle({ minHeight: "56px" });
    });

    it("gives « Réessayer » of a sale a 56 px touch target", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      server.use(saleFailsOnce("networkError"));
      await user.click(cashButton());
      await findOrderAlert();

      expect(retryButton()).toHaveStyle({ minHeight: "56px" });
    });
  });
});
