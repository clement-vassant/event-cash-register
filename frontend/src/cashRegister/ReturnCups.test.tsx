import { cleanup, screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import type { RequestHandler } from "msw";
import { openTheCashRegister } from "../test/openTheCashRegister";
import { renderAppAt } from "../test/renderApp";
import { requestsSent, requestsTo, server } from "../test/server";
import {
  CREPE_ID,
  cupReturnAnsweredOnce,
  cupReturnFailsOnce,
  cupReturnPending,
  cupReturnRefusedOnce,
  cupReturnSessionRefusedOnce,
  keptOnThePhone,
  keptOrderOnThePhone,
  keptReturnedCupsOnThePhone,
  LEMONADE_ID,
  returnCupsPath,
  salePending,
  standOpen,
  takeAnOrderPath,
  VILLAGE_FAIR_ACCESS_CODE,
  VILLAGE_FAIR_ID,
  villageFairCashRegister,
  villageFairWithoutCupReturns,
  villageFairWithoutCups,
  volunteerCashRegisterPage,
  VOLUNTEER_TOKEN,
  type CashRegisterView,
  type KeptOrder,
  type ReturnCupsBody,
} from "../test/volunteerApi";
import {
  addButton,
  addReturnedCupButton,
  cancelSaleButton,
  cardButton,
  cardStep,
  cashButton,
  clearOrderButton,
  confirmRefundButton,
  cupsLine,
  enterWith,
  findCashRegisterTitle,
  findRefundDialog,
  findRefundDialogAlert,
  findRefundingButton,
  findRefundReminder,
  findReturnedCupsAlert,
  findSaleRecorded,
  findStandClosed,
  keepCountingButton,
  menuLine,
  orderBar,
  paymentAcceptedButton,
  queryConfirmRefundButton,
  queryRefundButton,
  queryRefundDialog,
  queryRefundReminder,
  queryRemoveReturnedCupButton,
  queryReturnedCupsFrame,
  querySaleRecorded,
  recordingButton,
  refundButton,
  removeReturnedCupButton,
  returnedCupsFrame,
  textsOf,
  total,
  waitForRefundDialogToClose,
  waitForTotal,
} from "../test/volunteerScreens";

const villageFairPage = volunteerCashRegisterPage(VILLAGE_FAIR_ID);
const orderPath = takeAnOrderPath(VILLAGE_FAIR_ID);
const cupReturnsPath = returnCupsPath(VILLAGE_FAIR_ID);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const DEPOSIT_PER_CUP = "1,00 € par gobelet";
const REFUND_1_CUP = "Rembourser la consigne de 1 gobelet ?";
const REFUND_2_CUPS = "Rembourser la consigne de 2 gobelets ?";
const REFUND_3_CUPS = "Rembourser la consigne de 3 gobelets ?";
const GIVE_BACK_1_EURO = "1 gobelet rendu. Rendez 1,00 € au client.";
const GIVE_BACK_2_EUROS = "2 gobelets rendus. Rendez 2,00 € au client.";
const GIVE_BACK_3_EUROS = "3 gobelets rendus. Rendez 3,00 € au client.";
const CUP_RETURN_MAYBE_NOT_RECORDED =
  "Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez.";
const CUP_RETURN_NOT_RECORDED =
  "Ce retour n'a pas été enregistré : recomptez les gobelets.";
const ACCESS_EXPIRED = "Votre accès a expiré, saisissez à nouveau le code.";
const CASH_REGISTER_NOT_FOUND = "Cette caisse n'existe pas.";

const oneCrepe: KeptOrder = { quantities: { [CREPE_ID]: 1 }, cups: 0 };
const twoLemonades: KeptOrder = { quantities: { [LEMONADE_ID]: 2 }, cups: 0 };
const twoLemonadesAndTwoCups: KeptOrder = {
  quantities: { [LEMONADE_ID]: 2 },
  cups: 2,
};

// Every cup return the screen sent to where the returnCups link leads, oldest first.
async function cupReturnsSent(
  path: string = cupReturnsPath,
  method: string = "POST",
): Promise<ReturnCupsBody[]> {
  return Promise.all(
    requestsTo(method, path).map(
      (request) => request.clone().json() as Promise<ReturnCupsBody>,
    ),
  );
}

// The number the volunteer reads between « − » and « + » of the returned cups.
function returnedCups(count: string) {
  return within(returnedCupsFrame()).getByText(count);
}

function queryReturnedCupsAlert() {
  return within(returnedCupsFrame()).queryByRole("alert");
}

// As a volunteer who closes the tab and comes back to the cash register.
async function reloadThePage() {
  cleanup();
  const rendered = renderAppAt(villageFairPage);
  await findCashRegisterTitle("Village fair");
  return rendered;
}

async function countReturnedCups(user: UserEvent, cups: number) {
  for (let counted = 0; counted < cups; counted++) {
    await user.click(addReturnedCupButton());
  }
}

// A volunteer who counted the cups a customer brought back, next to an empty order.
async function returnedCupsAt(cups: number) {
  const opened = await openTheCashRegister();
  await waitForTotal("Total : 0,00 €");
  await countReturnedCups(opened.user, cups);
  return opened;
}

async function startRefunding(user: UserEvent, question: string) {
  await user.click(refundButton());
  return findRefundDialog(question);
}

async function refundAndConfirm(
  user: UserEvent,
  question: string = REFUND_2_CUPS,
) {
  await startRefunding(user, question);
  await user.click(confirmRefundButton());
}

// A volunteer who just refunded 2 returned cups, next to an empty order, and reads what to give back.
async function twoReturnedCupsRefunded() {
  const opened = await returnedCupsAt(2);
  await refundAndConfirm(opened.user);
  await findRefundReminder(GIVE_BACK_2_EUROS);
  await waitForRefundDialogToClose();
  return opened;
}

// The refund of the 2 returned cups gets `firstAnswer`, which never reaches the phone, and the volunteer taps
// « Annuler »: the doubt stays in the frame.
async function refundWithoutAnswerThenRenounce(
  user: UserEvent,
  firstAnswer: RequestHandler,
) {
  server.use(firstAnswer);
  await refundAndConfirm(user);
  await findRefundDialogAlert();
  await user.click(keepCountingButton());
  await waitForRefundDialogToClose();
  await findReturnedCupsAlert();
}

describe("Return cups", () => {
  describe("only a stand that lends cups refunds returned cups", () => {
    it("reads the group « Gobelets rendus » with « 1,00 € par gobelet » and 0, without « Retirer un gobelet rendu » nor « Rembourser la consigne », when the cash register carries the returnCups link", async () => {
      await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      expect(
        within(returnedCupsFrame()).getByText(DEPOSIT_PER_CUP),
      ).toBeInTheDocument();
      expect(returnedCups("0")).toBeInTheDocument();
      expect(addReturnedCupButton()).toBeEnabled();
      expect(queryRemoveReturnedCupButton()).not.toBeInTheDocument();
      expect(queryRefundButton()).not.toBeInTheDocument();
    });

    it("reads « Gobelets rendus » after « Gobelets », outside the order bar", async () => {
      await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");

      expect(cupsLine().compareDocumentPosition(returnedCupsFrame())).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(orderBar()).not.toContainElement(returnedCupsFrame());
    });

    it("reads the cup deposit of the cash register, « 0,50 € par gobelet », in the group and in the dialog", async () => {
      const halfAEuroPerCup: CashRegisterView = {
        ...villageFairCashRegister,
        cupDepositCents: 50,
      };
      const { user } = await openTheCashRegister({ view: halfAEuroPerCup });
      await waitForTotal("Total : 0,00 €");
      expect(
        within(returnedCupsFrame()).getByText("0,50 € par gobelet"),
      ).toBeInTheDocument();
      await countReturnedCups(user, 2);

      const dialog = await startRefunding(user, REFUND_2_CUPS);

      expect(
        within(dialog).getByText("0,50 € par gobelet"),
      ).toBeInTheDocument();
    });

    it("reads neither « Gobelets rendus » nor « Rembourser la consigne » at a stand that lends no cups", async () => {
      await openTheCashRegister({ view: villageFairWithoutCups });
      await waitForTotal("Total : 0,00 €");

      expect(queryReturnedCupsFrame()).not.toBeInTheDocument();
      expect(screen.queryByText(/Gobelets rendus/)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /gobelet rendu/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Rembourser la consigne" }),
      ).not.toBeInTheDocument();
    });

    it("shows « Gobelets » without « Gobelets rendus » when a stand that lends cups gives no returnCups link", async () => {
      await openTheCashRegister({ view: villageFairWithoutCupReturns });
      await waitForTotal("Total : 0,00 €");

      expect(cupsLine()).toBeInTheDocument();
      expect(queryReturnedCupsFrame()).not.toBeInTheDocument();
      expect(screen.queryByText(/Gobelets rendus/)).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /gobelet rendu/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Rembourser la consigne" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("a cup return counts at least 1 cup", () => {
    it("offers « Rembourser la consigne » from 1 returned cup, and no longer once the returned cups are back to 0", async () => {
      const { user } = await returnedCupsAt(1);
      expect(returnedCups("1")).toBeInTheDocument();
      expect(refundButton()).toBeEnabled();

      await user.click(removeReturnedCupButton());

      expect(returnedCups("0")).toBeInTheDocument();
      expect(queryRefundButton()).not.toBeInTheDocument();
      expect(queryRemoveReturnedCupButton()).not.toBeInTheDocument();
    });

    it("sends no request while the returned cups are counted", async () => {
      const { user, cupReturns } = await openTheCashRegister();
      await waitForTotal("Total : 0,00 €");
      const sentBefore = requestsSent();

      await countReturnedCups(user, 3);
      await user.click(removeReturnedCupButton());

      expect(returnedCups("2")).toBeInTheDocument();
      expect(requestsSent()).toEqual(sentBefore);
      expect(cupReturns.recorded()).toEqual([]);
    });
  });

  describe("a cup return is recorded only once the volunteer confirms", () => {
    it("opens a dialog named « Rembourser la consigne de 2 gobelets ? » that reads « 1,00 € par gobelet », with « Rembourser » and « Annuler », and sends no cup return", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);

      await user.click(refundButton());

      const dialog = await findRefundDialog(REFUND_2_CUPS);
      expect(within(dialog).getByText(DEPOSIT_PER_CUP)).toBeInTheDocument();
      expect(confirmRefundButton()).toBeEnabled();
      expect(keepCountingButton()).toBeEnabled();
      expect(await cupReturnsSent()).toEqual([]);
      expect(cupReturns.recorded()).toEqual([]);
    });

    it("asks « Rembourser la consigne de 1 gobelet ? » for 1 returned cup", async () => {
      const { user } = await returnedCupsAt(1);

      await user.click(refundButton());

      expect(await findRefundDialog(REFUND_1_CUP)).toBeInTheDocument();
    });

    it("puts the focus on « Annuler »", async () => {
      const { user } = await returnedCupsAt(2);

      await startRefunding(user, REFUND_2_CUPS);

      await waitFor(() => expect(keepCountingButton()).toHaveFocus());
    });

    it("closes the dialog, sends no cup return and still reads 2 returned cups with « Rembourser la consigne », which gets the focus back, when « Annuler » is tapped", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);
      await startRefunding(user, REFUND_2_CUPS);

      await user.click(keepCountingButton());

      await waitForRefundDialogToClose();
      expect(returnedCups("2")).toBeInTheDocument();
      expect(refundButton()).toBeEnabled();
      await waitFor(() => expect(refundButton()).toHaveFocus());
      expect(await cupReturnsSent()).toEqual([]);
      expect(cupReturns.recorded()).toEqual([]);
    });

    it("keeps the 2 returned cups, and sends no cup return, when « Escape » is pressed", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);
      await startRefunding(user, REFUND_2_CUPS);

      await user.keyboard("{Escape}");

      await waitForRefundDialogToClose();
      expect(returnedCups("2")).toBeInTheDocument();
      expect(refundButton()).toBeEnabled();
      expect(await cupReturnsSent()).toEqual([]);
      expect(cupReturns.recorded()).toEqual([]);
    });
  });

  describe("refunding returned cups records a cup return, at the cup deposit of the stand", () => {
    it("sends the cup return id and 2 cups to the returnCups link, with the volunteer session, and a cup return of 2 cups for 2,00 € is recorded", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);

      await refundAndConfirm(user);

      await findRefundReminder(GIVE_BACK_2_EUROS);
      const requests = requestsTo("POST", cupReturnsPath);
      expect(requests).toHaveLength(1);
      expect(requests[0].headers.get("Authorization")).toBe(
        `Bearer ${VOLUNTEER_TOKEN}`,
      );
      const [sent] = await cupReturnsSent();
      expect(sent).toEqual({
        cupReturnId: expect.stringMatching(UUID),
        cups: 2,
      });
      expect(cupReturns.recorded()).toEqual([
        { id: sent.cupReturnId, cups: 2, refundCents: 200 },
      ]);
    });

    it("follows the returnCups link of the cash register, wherever it leads and with its method", async () => {
      const elsewhere = "/api/v2/stalls/village-fair/cups-brought-back";
      const { user, cupReturns } = await openTheCashRegister({
        view: {
          ...villageFairCashRegister,
          _links: {
            ...villageFairCashRegister._links,
            returnCups: { href: elsewhere, method: "PUT" },
          },
        },
      });
      await waitForTotal("Total : 0,00 €");
      await countReturnedCups(user, 2);

      await refundAndConfirm(user);

      await findRefundReminder(GIVE_BACK_2_EUROS);
      expect(await cupReturnsSent(elsewhere, "PUT")).toEqual([
        { cupReturnId: expect.stringMatching(UUID), cups: 2 },
      ]);
      expect(await cupReturnsSent()).toEqual([]);
      expect(cupReturns.recorded()).toHaveLength(1);
    });
  });

  describe("once the cup return is recorded, the volunteer reads what to give back", () => {
    it.each([
      ["1 returned cup", 1, REFUND_1_CUP, GIVE_BACK_1_EURO],
      ["3 returned cups", 3, REFUND_3_CUPS, GIVE_BACK_3_EUROS],
    ])(
      "closes the dialog and reads what to give back as a status of the group for %s",
      async (_, cups, question, reminder) => {
        const { user } = await returnedCupsAt(cups);

        await refundAndConfirm(user, question);

        expect(await findRefundReminder(reminder)).toBeInTheDocument();
        await waitForRefundDialogToClose();
        expect(queryReturnedCupsAlert()).not.toBeInTheDocument();
      },
    );

    it("reads the number of cups and the amount of the answer, not ones worked out by the screen", async () => {
      const { user } = await returnedCupsAt(3);
      server.use(cupReturnAnsweredOnce({ cups: 2, refundCents: 250 }));

      await refundAndConfirm(user, REFUND_3_CUPS);

      expect(
        await findRefundReminder("2 gobelets rendus. Rendez 2,50 € au client."),
      ).toBeInTheDocument();
    });

    it("never asks about 0 cups while the dialog closes", async () => {
      const { user } = await returnedCupsAt(2);
      await startRefunding(user, REFUND_2_CUPS);
      const readInTheDialog: string[] = [];

      await user.click(confirmRefundButton());

      // The returned cups are back at 0 while the dialog fades out, and the frame stays hidden from roles until
      // it is gone: the dialog is read at each change of the screen, until it leaves.
      await waitFor(() => {
        const dialog = queryRefundDialog();
        if (dialog !== null) readInTheDialog.push(dialog.textContent ?? "");
        expect(dialog).not.toBeInTheDocument();
      });
      expect(
        readInTheDialog.filter((text) => /de 0 gobelet/.test(text)),
      ).toEqual([]);
    });

    it("no longer reads what to give back once « Crêpe » is added to the order", async () => {
      const { user } = await twoReturnedCupsRefunded();

      await user.click(addButton("Crêpe"));

      await waitForTotal("Total : 2,50 €");
      expect(queryRefundReminder()).not.toBeInTheDocument();
    });

    it("no longer reads what to give back once the returned cups are set to 1", async () => {
      const { user } = await twoReturnedCupsRefunded();

      await user.click(addReturnedCupButton());

      expect(returnedCups("1")).toBeInTheDocument();
      expect(queryRefundReminder()).not.toBeInTheDocument();
    });

    it("no longer reads what to give back once the order is cleared", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      await countReturnedCups(user, 2);
      await refundAndConfirm(user);
      await findRefundReminder(GIVE_BACK_2_EUROS);
      await waitForRefundDialogToClose();

      await user.click(clearOrderButton());
      await user.click(
        within(orderBar()).getByRole("button", { name: "Vider" }),
      );

      await waitForTotal("Total : 0,00 €");
      expect(queryRefundReminder()).not.toBeInTheDocument();
    });

    it("still reads what to give back, with « Vente enregistrée » in the order bar, when the order is paid as it was", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      await countReturnedCups(user, 2);
      await refundAndConfirm(user);
      await findRefundReminder(GIVE_BACK_2_EUROS);
      await waitForRefundDialogToClose();

      await user.click(cashButton());

      await findSaleRecorded();
      await waitForTotal("Total : 0,00 €");
      expect(await findRefundReminder(GIVE_BACK_2_EUROS)).toBeInTheDocument();
      expect(querySaleRecorded()).toBeInTheDocument();
    });

    it("no longer reads what to give back once the sale of the order is cancelled and its order comes back", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      await countReturnedCups(user, 2);
      await refundAndConfirm(user);
      await findRefundReminder(GIVE_BACK_2_EUROS);
      await waitForRefundDialogToClose();
      await user.click(cashButton());
      await findSaleRecorded();

      await user.click(cancelSaleButton());
      await user.click(
        within(await screen.findByRole("dialog")).getByRole("button", {
          name: "Annuler la vente",
        }),
      );

      await waitForTotal("Total : 4,00 €");
      await waitFor(() => expect(queryRefundReminder()).not.toBeInTheDocument());
    });

    it("no longer reads what to give back after a reload", async () => {
      await twoReturnedCupsRefunded();

      await reloadThePage();

      await waitForTotal("Total : 0,00 €");
      expect(returnedCups("0")).toBeInTheDocument();
      expect(queryRefundReminder()).not.toBeInTheDocument();
    });

    it("puts the focus on the title « Gobelets rendus »", async () => {
      await twoReturnedCupsRefunded();

      await waitFor(() =>
        expect(
          within(returnedCupsFrame()).getByText("Gobelets rendus"),
        ).toHaveFocus(),
      );
    });
  });

  describe("once refunded, the returned cups start again at 0", () => {
    it("reads 0 returned cups, without « Rembourser la consigne », and keeps nothing of the returned cups on the phone", async () => {
      await twoReturnedCupsRefunded();

      expect(returnedCups("0")).toBeInTheDocument();
      expect(queryRemoveReturnedCupButton()).not.toBeInTheDocument();
      expect(queryRefundButton()).not.toBeInTheDocument();
      expect(keptReturnedCupsOnThePhone(VILLAGE_FAIR_ID)).toBeNull();
    });

    it("refunds the next cup under another cup return id: two cup returns are recorded", async () => {
      const { user, cupReturns } = await twoReturnedCupsRefunded();
      await user.click(addReturnedCupButton());

      await refundAndConfirm(user, REFUND_1_CUP);

      await findRefundReminder(GIVE_BACK_1_EURO);
      const [first, next] = await cupReturnsSent();
      expect(next).toEqual({
        cupReturnId: expect.stringMatching(UUID),
        cups: 1,
      });
      expect(next.cupReturnId).not.toBe(first.cupReturnId);
      expect(cupReturns.recorded()).toEqual([
        { id: first.cupReturnId, cups: 2, refundCents: 200 },
        { id: next.cupReturnId, cups: 1, refundCents: 100 },
      ]);
    });
  });

  describe("returned cups are refunded in cash, however their deposit was paid", () => {
    it("reads « 2 gobelets rendus. Rendez 2,00 € au client. » after 2 « Lemonade 25 cl » and 2 cups were paid by card, and the sale of 6,00 € is still recorded by card, not cancelled", async () => {
      const { user, sales } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");
      await user.click(cardButton());
      await user.click(paymentAcceptedButton());
      await findSaleRecorded();
      await waitForTotal("Total : 0,00 €");
      await countReturnedCups(user, 2);

      await refundAndConfirm(user);

      expect(await findRefundReminder(GIVE_BACK_2_EUROS)).toBeInTheDocument();
      expect(sales.recorded()).toEqual([
        {
          id: expect.stringMatching(UUID),
          totalCents: 600,
          paymentMethod: "CARD",
          quantities: { [LEMONADE_ID]: 2 },
          cups: 2,
        },
      ]);
      expect(sales.cancelled()).toEqual([]);
    });

    it("still reads « Vente enregistrée » with « Annuler la vente » in the order bar, next to what to give back in the group", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      await user.click(cashButton());
      await findSaleRecorded();
      await waitForTotal("Total : 0,00 €");
      await countReturnedCups(user, 2);

      await refundAndConfirm(user);

      await findRefundReminder(GIVE_BACK_2_EUROS);
      await waitForRefundDialogToClose();
      expect(querySaleRecorded()).toBeInTheDocument();
      expect(cancelSaleButton()).toBeEnabled();
    });
  });

  describe("returned cups are refunded apart from the order in progress", () => {
    it("still holds 2 « Lemonade 25 cl » and 2 cups for « Total : 6,00 € », with « Espèces » and « Carte », sends no order to takeAnOrder and keeps the order of the phone as it was", async () => {
      const { user } = await openTheCashRegister({
        kept: twoLemonadesAndTwoCups,
      });
      await waitForTotal("Total : 6,00 €");
      await countReturnedCups(user, 1);

      await refundAndConfirm(user, REFUND_1_CUP);

      await findRefundReminder(GIVE_BACK_1_EURO);
      await waitForRefundDialogToClose();
      expect(textsOf(menuLine("Lemonade 25 cl"))).toEqual([
        "Lemonade 25 cl",
        "2,00 €",
        "2",
        "4,00 €",
      ]);
      expect(within(cupsLine()).getByText("2")).toBeInTheDocument();
      expect(total()).toHaveTextContent("Total : 6,00 €");
      expect(total()).not.toHaveAttribute("aria-busy", "true");
      expect(cashButton()).toBeEnabled();
      expect(cardButton()).toBeEnabled();
      expect(requestsTo("POST", orderPath)).toHaveLength(1);
      expect(keptOnThePhone(VILLAGE_FAIR_ID)).toStrictEqual(
        twoLemonadesAndTwoCups,
      );
    });

    it.each([
      [
        "the card step is open",
        async (user: UserEvent) => {
          await user.click(cardButton());
          expect(cardStep("2,50 €")).toBeInTheDocument();
        },
      ],
      [
        "a payment is being recorded",
        async (user: UserEvent) => {
          server.use(salePending());
          await user.click(cashButton());
          await recordingButton();
        },
      ],
    ])(
      "makes « Ajouter un gobelet rendu », « Retirer un gobelet rendu » and « Rembourser la consigne » inactive while %s",
      async (_, startPaying) => {
        const { user } = await openTheCashRegister({ kept: oneCrepe });
        await waitForTotal("Total : 2,50 €");
        await countReturnedCups(user, 1);

        await startPaying(user);

        expect(addReturnedCupButton()).toBeDisabled();
        expect(removeReturnedCupButton()).toBeDisabled();
        expect(refundButton()).toBeDisabled();
      },
    );
  });

  describe("while the cup return is being recorded", () => {
    it("reads « Enregistrement… » instead of « Rembourser », with « Annuler » inactive", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnPending());

      await refundAndConfirm(user);

      expect(await findRefundingButton()).toBeDisabled();
      expect(queryConfirmRefundButton()).not.toBeInTheDocument();
      expect(keepCountingButton()).toBeDisabled();
    });

    it("sends one cup return when « Rembourser » is tapped twice in a row", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnPending());
      await startRefunding(user, REFUND_2_CUPS);

      await user.dblClick(confirmRefundButton());

      await findRefundingButton();
      expect(await cupReturnsSent()).toHaveLength(1);
    });

    it("still asks « Rembourser la consigne de 2 gobelets ? » when « Escape » is pressed during « Enregistrement… »", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnPending());
      await refundAndConfirm(user);
      await findRefundingButton();

      await user.keyboard("{Escape}");

      // A dialog that closes fades out first: give it the time to, so that finding it proves it stayed.
      await new Promise((resolve) => setTimeout(resolve, 400));
      expect(await findRefundDialog(REFUND_2_CUPS)).toBeInTheDocument();
      expect(await findRefundingButton()).toBeDisabled();
    });

    it("keeps the cup return id on the phone, with the 2 returned cups, before the answer comes", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnPending());

      await refundAndConfirm(user);

      await findRefundingButton();
      const [sent] = await cupReturnsSent();
      expect(sent.cupReturnId).toMatch(UUID);
      expect(keptReturnedCupsOnThePhone(VILLAGE_FAIR_ID)).toStrictEqual({
        cups: 2,
        cupReturn: { id: sent.cupReturnId },
      });
    });
  });

  describe("refunding the same returned cups twice records one cup return", () => {
    it.each([
      ["the server fails", () => cupReturnFailsOnce("serverError")],
      [
        "the server cannot be reached",
        () => cupReturnFailsOnce("networkError"),
      ],
      [
        "the stand is no longer open",
        () => cupReturnRefusedOnce("EVENT_NOT_OPEN"),
      ],
    ])(
      "reads « Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez. » as an alert of the dialog, which still asks, with both buttons active and the focus on « Annuler », and the phone still keeps 2 returned cups, when %s",
      async (_, failure) => {
        const { user } = await returnedCupsAt(2);
        server.use(failure());

        await refundAndConfirm(user);

        expect(await findRefundDialogAlert()).toHaveTextContent(
          CUP_RETURN_MAYBE_NOT_RECORDED,
        );
        expect(await findRefundDialog(REFUND_2_CUPS)).toBeInTheDocument();
        expect(confirmRefundButton()).toBeEnabled();
        expect(keepCountingButton()).toBeEnabled();
        await waitFor(() => expect(keepCountingButton()).toHaveFocus());
        expect(keptReturnedCupsOnThePhone(VILLAGE_FAIR_ID)).toMatchObject({
          cups: 2,
        });
      },
    );

    it("reads what to give back when the first answer was lost and « Rembourser » is tapped again: the same cup return id is sent twice, one cup return of 2 cups is recorded", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);
      server.use(cupReturns.answerLostOnce());
      await refundAndConfirm(user);
      expect(await findRefundDialogAlert()).toHaveTextContent(
        CUP_RETURN_MAYBE_NOT_RECORDED,
      );

      await user.click(confirmRefundButton());

      expect(await findRefundReminder(GIVE_BACK_2_EUROS)).toBeInTheDocument();
      const [first, ...replays] = await cupReturnsSent();
      expect(first).toEqual({
        cupReturnId: expect.stringMatching(UUID),
        cups: 2,
      });
      expect(replays).toEqual([first]);
      expect(cupReturns.recorded()).toEqual([
        { id: first.cupReturnId, cups: 2, refundCents: 200 },
      ]);
    });

    it("reads the alert in the group, above « Rembourser la consigne », with 2 returned cups, once « Annuler » is tapped after the alert", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnFailsOnce("networkError"));
      await refundAndConfirm(user);
      await findRefundDialogAlert();

      await user.click(keepCountingButton());

      await waitForRefundDialogToClose();
      const alert = await findReturnedCupsAlert();
      expect(alert).toHaveTextContent(CUP_RETURN_MAYBE_NOT_RECORDED);
      expect(alert.compareDocumentPosition(refundButton())).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(refundButton()).toBeEnabled();
      expect(returnedCups("2")).toBeInTheDocument();
    });

    it("sends the same cup return id when the volunteer asks again from the group, and reads what to give back instead of the alert", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);
      await refundWithoutAnswerThenRenounce(
        user,
        cupReturnFailsOnce("networkError"),
      );

      await refundAndConfirm(user);

      expect(await findRefundReminder(GIVE_BACK_2_EUROS)).toBeInTheDocument();
      expect(queryReturnedCupsAlert()).not.toBeInTheDocument();
      const [first, ...replays] = await cupReturnsSent();
      expect(first.cupReturnId).toMatch(UUID);
      expect(replays).toEqual([first]);
      expect(cupReturns.recorded()).toEqual([
        { id: first.cupReturnId, cups: 2, refundCents: 200 },
      ]);
    });

    it.each([
      [
        "set to 3",
        async (user: UserEvent) => {
          await user.click(addReturnedCupButton());
        },
        { cups: 3, question: REFUND_3_CUPS, reminder: GIVE_BACK_3_EUROS },
      ],
      [
        "changed, even back to 2",
        async (user: UserEvent) => {
          await user.click(addReturnedCupButton());
          await user.click(removeReturnedCupButton());
        },
        { cups: 2, question: REFUND_2_CUPS, reminder: GIVE_BACK_2_EUROS },
      ],
    ])(
      "sends another cup return id, and no longer reads the alert, once the returned cups were %s after a refund that got no answer",
      async (_, changeTheReturnedCups, { cups, question, reminder }) => {
        const { user, cupReturns } = await returnedCupsAt(2);
        await refundWithoutAnswerThenRenounce(
          user,
          cupReturns.answerLostOnce(),
        );

        await changeTheReturnedCups(user);

        expect(queryReturnedCupsAlert()).not.toBeInTheDocument();
        await refundAndConfirm(user, question);
        await findRefundReminder(reminder);
        const [first, next, ...others] = await cupReturnsSent();
        expect(next).toEqual({
          cupReturnId: expect.stringMatching(UUID),
          cups,
        });
        expect(next.cupReturnId).not.toBe(first.cupReturnId);
        expect(others).toEqual([]);
        expect(cupReturns.recorded().map((recorded) => recorded.id)).toEqual([
          first.cupReturnId,
          next.cupReturnId,
        ]);
      },
    );
  });

  describe("the returned cups survive a reload of the page", () => {
    it("still reads 2 returned cups with « Rembourser la consigne » after a reload", async () => {
      await returnedCupsAt(2);

      await reloadThePage();

      await waitForTotal("Total : 0,00 €");
      expect(returnedCups("2")).toBeInTheDocument();
      expect(refundButton()).toBeEnabled();
    });

    it("refunds under the same cup return id after a reload before the answer: one cup return is recorded", async () => {
      const { user, cupReturns } = await returnedCupsAt(2);
      server.use(cupReturns.answerLostOnce());
      await refundAndConfirm(user);
      await findRefundDialogAlert();
      const reloaded = await reloadThePage();
      await waitForTotal("Total : 0,00 €");

      await refundAndConfirm(reloaded.user);

      await findRefundReminder(GIVE_BACK_2_EUROS);
      const [first, ...replays] = await cupReturnsSent();
      expect(first.cupReturnId).toMatch(UUID);
      expect(replays).toEqual([first]);
      expect(cupReturns.recorded()).toEqual([
        { id: first.cupReturnId, cups: 2, refundCents: 200 },
      ]);
    });

    it.each([
      ["is not JSON", "{not json"],
      ["counts 0 cups", { cups: 0 }],
      ["counts a negative number of cups", { cups: -1 }],
      ["counts cups that are not a whole number", { cups: 1.5 }],
    ])(
      "reads 0 returned cups, without « Rembourser la consigne », when the kept entry %s",
      async (_, kept) => {
        await openTheCashRegister({ returnedCups: kept });
        await waitForTotal("Total : 0,00 €");

        expect(returnedCups("0")).toBeInTheDocument();
        expect(queryRemoveReturnedCupButton()).not.toBeInTheDocument();
        expect(queryRefundButton()).not.toBeInTheDocument();
      },
    );
  });

  describe("when the volunteer session is refused while refunding", () => {
    it("asks for the code again with « Votre accès a expiré, saisissez à nouveau le code. », then opens on 2 returned cups and refunds them under the same cup return id", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user, cupReturns } = await returnedCupsAt(2);
      server.use(cupReturnSessionRefusedOnce());
      await refundAndConfirm(user);
      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(ACCESS_EXPIRED),
      );

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      await waitForTotal("Total : 0,00 €");
      expect(returnedCups("2")).toBeInTheDocument();
      await refundAndConfirm(user);
      await findRefundReminder(GIVE_BACK_2_EUROS);
      const [refused, ...replays] = await cupReturnsSent();
      expect(refused.cupReturnId).toMatch(UUID);
      expect(replays).toEqual([refused]);
      expect(cupReturns.recorded()).toEqual([
        { id: refused.cupReturnId, cups: 2, refundCents: 200 },
      ]);
    });
  });

  describe("when the event is gone while refunding", () => {
    it("asks for the code again with « Cette caisse n'existe pas. » and forgets the returned cups and the order of the phone", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      await countReturnedCups(user, 2);
      server.use(cupReturnRefusedOnce("EVENT_NOT_FOUND"));

      await refundAndConfirm(user);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        CASH_REGISTER_NOT_FOUND,
      );
      expect(
        screen.getByRole("textbox", { name: "Code d'accès" }),
      ).toBeInTheDocument();
      expect(keptReturnedCupsOnThePhone(VILLAGE_FAIR_ID)).toBeNull();
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });
  });

  describe("when the stand was closed while refunding", () => {
    it("reads « La caisse est fermée. » and forgets the returned cups and the order of the phone", async () => {
      const { user } = await openTheCashRegister({ kept: oneCrepe });
      await waitForTotal("Total : 2,50 €");
      await countReturnedCups(user, 2);
      server.use(cupReturnRefusedOnce("STAND_CLOSED"));

      await refundAndConfirm(user);

      expect(await findStandClosed()).toBeInTheDocument();
      expect(queryReturnedCupsFrame()).not.toBeInTheDocument();
      expect(keptReturnedCupsOnThePhone(VILLAGE_FAIR_ID)).toBeNull();
      expect(keptOrderOnThePhone(VILLAGE_FAIR_ID)).toEqual({
        quantities: {},
        cups: 0,
      });
    });
  });

  describe("a cup return the API refuses", () => {
    it.each([
      "NO_CUPS_TO_RETURN",
      "STAND_LENDS_NO_CUPS",
      "CUP_RETURN_ALREADY_RECORDED",
    ] as const)(
      "closes the dialog and reads « Ce retour n'a pas été enregistré : recomptez les gobelets. » as an alert of the group, with 0 returned cups and nothing kept on the phone, for %s",
      async (code) => {
        const { user } = await returnedCupsAt(2);
        server.use(cupReturnRefusedOnce(code));

        await refundAndConfirm(user);

        expect(await findReturnedCupsAlert()).toHaveTextContent(
          CUP_RETURN_NOT_RECORDED,
        );
        await waitForRefundDialogToClose();
        expect(returnedCups("0")).toBeInTheDocument();
        expect(queryRefundButton()).not.toBeInTheDocument();
        expect(queryRefundReminder()).not.toBeInTheDocument();
        expect(keptReturnedCupsOnThePhone(VILLAGE_FAIR_ID)).toBeNull();
      },
    );

    it("no longer reads the alert once a returned cup is counted again", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnRefusedOnce("CUP_RETURN_ALREADY_RECORDED"));
      await refundAndConfirm(user);
      await findReturnedCupsAlert();
      await waitForRefundDialogToClose();

      await user.click(addReturnedCupButton());

      expect(returnedCups("1")).toBeInTheDocument();
      expect(queryReturnedCupsAlert()).not.toBeInTheDocument();
    });

    it("puts the focus on the title « Gobelets rendus »", async () => {
      const { user } = await returnedCupsAt(2);
      server.use(cupReturnRefusedOnce("CUP_RETURN_ALREADY_RECORDED"));

      await refundAndConfirm(user);

      await findReturnedCupsAlert();
      await waitFor(() =>
        expect(
          within(returnedCupsFrame()).getByText("Gobelets rendus"),
        ).toHaveFocus(),
      );
    });
  });

  describe("touch targets", () => {
    it("gives « Ajouter un gobelet rendu », « Retirer un gobelet rendu » and « Rembourser la consigne » a 56 px touch target", async () => {
      await returnedCupsAt(1);

      expect(addReturnedCupButton()).toHaveStyle({
        width: "56px",
        height: "56px",
      });
      expect(removeReturnedCupButton()).toHaveStyle({
        width: "56px",
        height: "56px",
      });
      expect(refundButton()).toHaveStyle({ minHeight: "56px" });
    });

    it("gives « Rembourser » and « Annuler » of the dialog a 56 px touch target", async () => {
      const { user } = await returnedCupsAt(2);

      await startRefunding(user, REFUND_2_CUPS);

      expect(confirmRefundButton()).toHaveStyle({ minHeight: "56px" });
      expect(keepCountingButton()).toHaveStyle({ minHeight: "56px" });
    });
  });
});
