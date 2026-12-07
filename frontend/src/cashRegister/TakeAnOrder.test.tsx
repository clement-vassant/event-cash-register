import { cleanup, screen, waitFor, within } from "@testing-library/react";
import type { RequestHandler } from "msw";
import { renderAppAt } from "../test/renderApp";
import { lastRequestTo, requestsTo, server } from "../test/server";
import {
  cashRegisterShown,
  CANDY_FLOSS_ID,
  CREPE_ID,
  keepOrderOnThePhone,
  keptOrderOnThePhone,
  LEMONADE_ID,
  orderAnsweredLate,
  orderFailsOnce,
  orderPending,
  orderRefusedOnce,
  orderSessionRefusedOnce,
  orderTaken,
  standOpen,
  storedVolunteerToken,
  storeVolunteerToken,
  SUMMER_FESTIVAL_ID,
  takeAnOrderPath,
  VILLAGE_FAIR_ACCESS_CODE,
  VILLAGE_FAIR_ID,
  villageFairCashRegister,
  villageFairWithoutCups,
  villageFairWithoutOrders,
  volunteerCashRegisterPage,
  VOLUNTEER_TOKEN,
  type CashRegisterView,
  type KeptOrder,
} from "../test/volunteerApi";
import {
  addButton,
  cupsLine,
  enterWith,
  findCashRegisterTitle,
  menuLine,
  menuLines,
  orderBar,
  queryRemoveButton,
  removeButton,
  textsOf,
  total,
  waitForTotal,
} from "../test/volunteerScreens";

const villageFairPage = volunteerCashRegisterPage(VILLAGE_FAIR_ID);
const orderPath = takeAnOrderPath(VILLAGE_FAIR_ID);

// A volunteer already in the cash register of the village fair, on a phone that may keep an order in progress.
async function openTheCashRegister({
  view = villageFairCashRegister,
  kept,
  answeringFirst = [],
}: {
  view?: CashRegisterView;
  kept?: KeptOrder;
  answeringFirst?: RequestHandler[];
} = {}) {
  storeVolunteerToken(VILLAGE_FAIR_ID);
  if (kept !== undefined) keepOrderOnThePhone(VILLAGE_FAIR_ID, kept);
  // Handlers given to one server.use call answer in their order, so the ones that must answer first come first.
  server.use(
    ...answeringFirst,
    cashRegisterShown(VILLAGE_FAIR_ID, view),
    orderTaken(view),
  );
  const rendered = renderAppAt(villageFairPage);
  await findCashRegisterTitle("Village fair");
  return rendered;
}

async function lastOrderSent(path: string = orderPath): Promise<unknown> {
  return lastRequestTo("POST", path).json();
}

describe("Take an order", () => {
  describe("an order is made of items of the menu, each with its quantity", () => {
    it("shows 2 « Lemonade 25 cl » for 4,00 € after adding one to an order that holds 1", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 2,00 €");

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : 4,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
    });

    it("leaves the line of an item at 0, without amount, once its last one is taken off", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 1, [CREPE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 4,50 €");

      await user.click(removeButton("Crêpe"));

      await waitForTotal("Total : 2,00 €");
      expect(textsOf(menuLine("Crêpe"))).toEqual(["Crêpe", "2,50 €", "0"]);
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "1",
        "2,00 €",
      ]);
    });

    it("shows the lines in the order of the menu, whatever the order they were added in", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [CREPE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 2,50 €");

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : 4,50 €");
      expect(menuLines().map(textsOf)).toEqual([
        ["Lemonade 25 cl", "2,00 €", "1", "2,00 €"],
        ["Crêpe", "2,50 €", "1", "2,50 €"],
      ]);
    });

    it("offers no « Retirer » for an item at 0, but « Ajouter »", async () => {
      await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      expect(queryRemoveButton("Lemonade 25 cl")).not.toBeInTheDocument();
      expect(addButton("Lemonade 25 cl")).toBeEnabled();
    });

    it("shows no amount on the line of an item at 0", async () => {
      await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "0",
      ]);
    });
  });

  describe("the total is the items at their menu price plus the cups at the cup deposit", () => {
    it("reads « Total : 8,50 € » for 2 « Lemonade 25 cl », 1 « Crêpe » and 2 cups", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 2, [CREPE_ID]: 1 }, cups: 1 },
      });
      await waitForTotal("Total : 7,50 €");

      await user.click(addButton("un gobelet"));

      await waitForTotal("Total : 8,50 €");
    });

    it("shows the cups at the cup deposit, with their amount", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 2 }, cups: 1 },
      });
      await waitForTotal("Total : 5,00 €");

      await user.click(addButton("un gobelet"));

      await waitForTotal("Total : 6,00 €");
      expect(within(cupsLine()).getByText("2")).toBeInTheDocument();
      expect(within(cupsLine()).getByText("2,00 €")).toBeInTheDocument();
    });

    it("reads « Total : 4,00 € » once the cups of 2 « Lemonade 25 cl » are back to 0", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 2 }, cups: 1 },
      });
      await waitForTotal("Total : 5,00 €");

      await user.click(removeButton("un gobelet"));

      await waitForTotal("Total : 4,00 €");
      expect(within(cupsLine()).getByText("0")).toBeInTheDocument();
      expect(within(cupsLine()).queryByText(/€/)).not.toBeInTheDocument();
    });

    it("offers no « Retirer un gobelet » at 0 cups", async () => {
      await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      expect(queryRemoveButton("un gobelet")).not.toBeInTheDocument();
    });

    it("reads « Total : 1,00 € » for 1 cup without any item", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("un gobelet"));

      await waitForTotal("Total : 1,00 €");
    });

    it("reads « Commande vide » and « Total : 0,00 € » once the only « Crêpe » is taken off", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [CREPE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 2,50 €");

      await user.click(removeButton("Crêpe"));

      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
    });
  });

  describe("a new order takes no cups", () => {
    it("opens with « Commande vide », « Total : 0,00 € » and 0 cups when no order is kept", async () => {
      await openTheCashRegister();

      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
      expect(within(cupsLine()).getByText("0")).toBeInTheDocument();
    });

    it("asks the API for the total of the empty order when it opens, rather than counting it", async () => {
      await openTheCashRegister();

      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("sends 0 cups with a « Lemonade 25 cl » added to a new order", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : 2,00 €");
      expect(await lastOrderSent()).toEqual({
        quantities: { [LEMONADE_ID]: 1 },
        cups: 0,
      });
    });
  });

  describe("the order sent to the API", () => {
    it("sends every quantity of the order and its cups, with the volunteer session", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Crêpe"));
      await user.click(addButton("un gobelet"));

      await waitForTotal("Total : 7,50 €");
      const request = lastRequestTo("POST", orderPath);
      expect(request.headers.get("Authorization")).toBe(
        `Bearer ${VOLUNTEER_TOKEN}`,
      );
      expect(await request.json()).toEqual({
        quantities: { [LEMONADE_ID]: 2, [CREPE_ID]: 1 },
        cups: 1,
      });
    });

    it("sends no item at 0 once its last one is taken off", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 2,00 €");

      await user.click(removeButton("Lemonade 25 cl"));

      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("sends one order per tap", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : 4,00 €");
      const sent = await Promise.all(
        requestsTo("POST", orderPath).map((request) => request.json()),
      );
      expect(sent).toEqual([
        { quantities: {}, cups: 0 },
        { quantities: { [LEMONADE_ID]: 1 }, cups: 0 },
        { quantities: { [LEMONADE_ID]: 2 }, cups: 0 },
      ]);
    });

    it("follows the takeAnOrder link of the cash register, wherever it leads", async () => {
      const elsewhere = "/api/v2/stalls/village-fair/basket-pricing";
      const view: CashRegisterView = {
        ...villageFairCashRegister,
        _links: { takeAnOrder: { href: elsewhere, method: "POST" } },
      };
      const { user } = await openTheCashRegister({ view });
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 2,50 €");
      expect(await lastOrderSent(elsewhere)).toEqual({
        quantities: { [CREPE_ID]: 1 },
        cups: 0,
      });
      expect(requestsTo("POST", orderPath)).toEqual([]);
    });
  });

  describe("a cash register that gives no link to take an order", () => {
    it("shows the menu without « Ajouter » nor « Retirer »", async () => {
      await openTheCashRegister({ view: villageFairWithoutOrders });

      expect(menuLines()).toHaveLength(2);
      expect(
        screen.queryByRole("button", { name: /^(Ajouter|Retirer) / }),
      ).not.toBeInTheDocument();
    });

    it("shows no order bar and asks for no total", async () => {
      await openTheCashRegister({ view: villageFairWithoutOrders });

      expect(
        screen.queryByRole("region", { name: "Commande" }),
      ).not.toBeInTheDocument();
      expect(requestsTo("POST", orderPath)).toEqual([]);
    });
  });

  describe("while the total is computed", () => {
    it("shows the new quantity at once", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      server.use(orderPending());

      await user.click(addButton("Lemonade 25 cl"));

      expect(
        within(menuLine("Lemonade 25 cl")).getByText("1"),
      ).toBeInTheDocument();
    });

    it("says « Calcul… » in a busy total", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      server.use(orderPending());

      await user.click(addButton("Lemonade 25 cl"));

      await waitFor(() => expect(total()).toHaveAttribute("aria-busy", "true"));
      expect(total()).toHaveTextContent("Calcul…");
    });

    it("keeps « Ajouter » and « Retirer » usable", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      server.use(orderPending());

      await user.click(addButton("Lemonade 25 cl"));

      await waitFor(() => expect(total()).toHaveAttribute("aria-busy", "true"));
      expect(addButton("Lemonade 25 cl")).toBeEnabled();
      expect(removeButton("Lemonade 25 cl")).toBeEnabled();
    });

    it("shows only the answer to the last tap, even when an earlier one answers after it", async () => {
      const lateFirstTap = orderAnsweredLate(
        (order) => order.quantities[LEMONADE_ID] === 1,
      );
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      server.use(lateFirstTap.handler);

      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Lemonade 25 cl"));
      await waitForTotal("Total : 4,00 €");
      await lateFirstTap.release();

      await waitForTotal("Total : 4,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
    });
  });

  describe("a stand whose cup deposit is 0 lends no cups", () => {
    it("shows neither « Gobelets » nor « Consigne gobelet »", async () => {
      const { user } = await openTheCashRegister({
        view: villageFairWithoutCups,
      });
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : 2,00 €");
      expect(
        screen.queryByRole("group", { name: "Gobelets" }),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(/Gobelets/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Consigne gobelet/)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /gobelet/ }),
      ).not.toBeInTheDocument();
    });

    it("sends 0 cups", async () => {
      const { user } = await openTheCashRegister({
        view: villageFairWithoutCups,
      });
      await waitForTotal("Total : 0,00 €");

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : 2,00 €");
      expect(await lastOrderSent()).toEqual({
        quantities: { [LEMONADE_ID]: 1 },
        cups: 0,
      });
    });
  });

  describe("the cash register shows the cup deposit of a stand that lends cups", () => {
    it("reads « Consigne gobelet : 1,00 € »", async () => {
      await openTheCashRegister();

      expect(
        await screen.findByText("Consigne gobelet : 1,00 €"),
      ).toBeInTheDocument();
    });
  });

  describe("clearing the order, once confirmed, starts over for the next customer", () => {
    const twoLemonadesAndTwoCups: KeptOrder = {
      quantities: { [LEMONADE_ID]: 2 },
      cups: 2,
    };

    it("offers no « Vider la commande » while the order is empty", async () => {
      await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      expect(
        screen.queryByRole("button", { name: "Vider la commande" }),
      ).not.toBeInTheDocument();
    });

    it("asks « Vider la commande ? » before clearing, with the focus on « Annuler »", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );

      expect(
        within(orderBar()).getByText("Vider la commande ?"),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Vider" })).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Annuler" })).toHaveFocus(),
      );
    });

    it("reads « Commande vide » with 0 cups once the volunteer confirms", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );
      await user.click(screen.getByRole("button", { name: "Vider" }));

      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
      expect(within(cupsLine()).getByText("0")).toBeInTheDocument();
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "0",
      ]);
    });

    it("asks the API for the total of the cleared order", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );
      await user.click(screen.getByRole("button", { name: "Vider" }));

      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("puts the focus on « Carte » once the order is cleared", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );
      await user.click(screen.getByRole("button", { name: "Vider" }));

      await waitFor(() =>
        expect(
          screen.getByRole("heading", { level: 2, name: "Carte" }),
        ).toHaveFocus(),
      );
    });

    it("starts the next customer on an empty order after a reload", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");
      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );
      await user.click(screen.getByRole("button", { name: "Vider" }));
      await waitForTotal("Total : 0,00 €");
      cleanup();

      renderAppAt(villageFairPage);

      await findCashRegisterTitle("Village fair");
      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("keeps 2 « Lemonade 25 cl » and 2 cups when the volunteer cancels", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );
      await user.click(screen.getByRole("button", { name: "Annuler" }));

      expect(total()).toHaveTextContent("Total : 6,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
      expect(within(cupsLine()).getByText("2")).toBeInTheDocument();
      expect(requestsTo("POST", orderPath)).toHaveLength(1);
    });

    it("puts the focus back on « Vider la commande » when the volunteer cancels", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");

      await user.click(
        screen.getByRole("button", { name: "Vider la commande" }),
      );
      await user.click(screen.getByRole("button", { name: "Annuler" }));

      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Vider la commande" }),
        ).toHaveFocus(),
      );
      expect(screen.queryByText("Vider la commande ?")).not.toBeInTheDocument();
    });
  });

  describe("the order survives a reload of the page", () => {
    it("still holds 2 « Lemonade 25 cl » when the volunteer comes back to the cash register", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      await user.click(addButton("Lemonade 25 cl"));
      await user.click(addButton("Lemonade 25 cl"));
      await waitForTotal("Total : 4,00 €");
      cleanup();

      renderAppAt(villageFairPage);

      await findCashRegisterTitle("Village fair");
      await waitForTotal("Total : 4,00 €");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
    });

    it("asks the API for the total of the kept order when the cash register opens", async () => {
      await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 2 }, cups: 1 },
      });

      await waitForTotal("Total : 5,00 €");
      expect(requestsTo("POST", orderPath)).toHaveLength(1);
      expect(await lastOrderSent()).toEqual({
        quantities: { [LEMONADE_ID]: 2 },
        cups: 1,
      });
    });

    it("starts an empty order when only another event keeps one on the phone", async () => {
      keepOrderOnThePhone(SUMMER_FESTIVAL_ID, {
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      });

      await openTheCashRegister();

      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("starts an empty order when the kept order cannot be read", async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      localStorage.setItem(`volunteerOrder:${VILLAGE_FAIR_ID}`, "{not json");

      await openTheCashRegister();

      await waitForTotal("Total : 0,00 €");
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });
  });

  describe("when the server cannot be reached", () => {
    it.each([
      ["the server fails", orderFailsOnce("serverError")],
      ["the server cannot be reached", orderFailsOnce("networkError")],
      ["the stand is no longer open", orderRefusedOnce("EVENT_NOT_OPEN")],
    ])(
      "says « Impossible de joindre le serveur. Réessayez. » in the order bar when %s",
      async (_, failure) => {
        const { user } = await openTheCashRegister();
        await waitForTotal("Total : 0,00 €");
        server.use(failure);

        await user.click(addButton("Lemonade 25 cl"));

        expect(await within(orderBar()).findByRole("alert")).toHaveTextContent(
          "Impossible de joindre le serveur. Réessayez.",
        );
      },
    );

    it("shows no line amount that no longer matches its quantity", async () => {
      const { user } = await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 1 }, cups: 1 },
      });
      await waitForTotal("Total : 3,00 €");
      server.use(orderFailsOnce("networkError"));

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : —");
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
      ]);
      expect(within(cupsLine()).queryByText("1,00 €")).not.toBeInTheDocument();
    });

    it("reads « Total : — » and keeps the quantities", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      server.use(orderFailsOnce("networkError"));

      await user.click(addButton("Lemonade 25 cl"));

      await waitForTotal("Total : —");
      expect(
        within(menuLine("Lemonade 25 cl")).getByText("1"),
      ).toBeInTheDocument();
    });

    it("shows the total once « Réessayer » sends the order again", async () => {
      const { user } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      server.use(orderFailsOnce("networkError"));
      await user.click(addButton("Lemonade 25 cl"));

      await user.click(
        await within(orderBar()).findByRole("button", { name: "Réessayer" }),
      );

      await waitForTotal("Total : 2,00 €");
      expect(within(orderBar()).queryByRole("alert")).not.toBeInTheDocument();
      expect(await lastOrderSent()).toEqual({
        quantities: { [LEMONADE_ID]: 1 },
        cups: 0,
      });
    });
  });

  describe("when the volunteer session is refused", () => {
    beforeEach(() =>
      keepOrderOnThePhone(VILLAGE_FAIR_ID, {
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      }),
    );

    it("asks for the code again with « Votre accès a expiré, saisissez à nouveau le code. »", async () => {
      await openTheCashRegister({
        answeringFirst: [orderSessionRefusedOnce()],
      });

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

    it("brings the kept order back once the code is typed again", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user } = await openTheCashRegister({
        answeringFirst: [orderSessionRefusedOnce()],
      });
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
    });
  });

  describe("when the event is gone", () => {
    beforeEach(() =>
      keepOrderOnThePhone(VILLAGE_FAIR_ID, {
        quantities: { [LEMONADE_ID]: 2 },
        cups: 0,
      }),
    );

    it("asks for the code again with « Cette caisse n'existe pas. »", async () => {
      await openTheCashRegister({
        answeringFirst: [orderRefusedOnce("EVENT_NOT_FOUND")],
      });

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Cette caisse n'existe pas.",
      );
      expect(
        screen.getByRole("textbox", { name: "Code d'accès" }),
      ).toBeInTheDocument();
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBeUndefined();
    });

    it("forgets the kept order", async () => {
      await openTheCashRegister({
        answeringFirst: [orderRefusedOnce("EVENT_NOT_FOUND")],
      });

      await screen.findByText("Cette caisse n'existe pas.");
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });
  });

  describe("a kept order the API no longer takes", () => {
    it("says « Cette commande n'était plus valable : elle a été vidée. » for an item no longer on the menu", async () => {
      await openTheCashRegister({
        kept: { quantities: { [CANDY_FLOSS_ID]: 1 }, cups: 0 },
      });

      expect(
        await screen.findByText(
          "Cette commande n'était plus valable : elle a été vidée.",
        ),
      ).toBeInTheDocument();
      expect(
        screen
          .getByText("Cette commande n'était plus valable : elle a été vidée.")
          .closest('[role="status"]'),
      ).not.toBeNull();
    });

    it("shows the empty order as the API totals it, after an item no longer on the menu", async () => {
      await openTheCashRegister({
        kept: { quantities: { [CANDY_FLOSS_ID]: 1 }, cups: 0 },
      });

      await waitForTotal("Total : 0,00 €");
      expect(within(orderBar()).getByText("Commande vide")).toBeInTheDocument();
      expect(await lastOrderSent()).toEqual({ quantities: {}, cups: 0 });
    });

    it("forgets the order once emptied", async () => {
      await openTheCashRegister({
        kept: { quantities: { [CANDY_FLOSS_ID]: 1 }, cups: 0 },
      });

      await screen.findByText(
        "Cette commande n'était plus valable : elle a été vidée.",
      );
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });

    it("empties kept cups on a stand that lends none", async () => {
      await openTheCashRegister({
        view: villageFairWithoutCups,
        kept: { quantities: { [LEMONADE_ID]: 1 }, cups: 2 },
      });

      expect(
        await screen.findByText(
          "Cette commande n'était plus valable : elle a été vidée.",
        ),
      ).toBeInTheDocument();
      await waitForTotal("Total : 0,00 €");
    });

    it.each(["INVALID_QUANTITY", "INVALID_CUP_COUNT"] as const)(
      "empties the order the API refuses with %s",
      async (code) => {
        await openTheCashRegister({
          answeringFirst: [orderRefusedOnce(code)],
          kept: { quantities: { [LEMONADE_ID]: 1 }, cups: 0 },
        });

        expect(
          await screen.findByText(
            "Cette commande n'était plus valable : elle a été vidée.",
          ),
        ).toBeInTheDocument();
        await waitForTotal("Total : 0,00 €");
      },
    );
  });

  describe("touch targets", () => {
    it("gives « Ajouter » and « Retirer » of an item a 56 px touch target", async () => {
      await openTheCashRegister({
        kept: { quantities: { [LEMONADE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 2,00 €");

      expect(addButton("Lemonade 25 cl")).toHaveStyle({
        width: "56px",
        height: "56px",
      });
      expect(removeButton("Lemonade 25 cl")).toHaveStyle({
        width: "56px",
        height: "56px",
      });
    });

    it("gives « Ajouter un gobelet » and « Retirer un gobelet » a 56 px touch target", async () => {
      await openTheCashRegister({ kept: { quantities: {}, cups: 1 } });
      await waitForTotal("Total : 1,00 €");

      expect(addButton("un gobelet")).toHaveStyle({
        width: "56px",
        height: "56px",
      });
      expect(removeButton("un gobelet")).toHaveStyle({
        width: "56px",
        height: "56px",
      });
    });

    it("gives « Vider la commande » a 56 px touch target", async () => {
      await openTheCashRegister({
        kept: { quantities: { [CREPE_ID]: 1 }, cups: 0 },
      });
      await waitForTotal("Total : 2,50 €");

      expect(
        screen.getByRole("button", { name: "Vider la commande" }),
      ).toHaveStyle({ minHeight: "56px" });
    });
  });
});
