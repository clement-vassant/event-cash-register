import { cleanup, screen, waitFor } from "@testing-library/react";
import { organizerSession } from "../test/organizerApi";
import { openTheCashRegister } from "../test/openTheCashRegister";
import { currentPath, renderAppAt } from "../test/renderApp";
import { requestsTo, server } from "../test/server";
import {
  keptOnThePhone,
  LEMONADE_ID,
  payAnOrderInCashPath,
  standClosed,
  storedVolunteerToken,
  storeVolunteerToken,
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
  cashButton,
  confirmCancellationButton,
  enterWith,
  findCancelDialog,
  findSaleRecorded,
  findStandClosed,
  paymentAcceptedButton,
  queryCancelDialog,
  waitForTotal,
} from "../test/volunteerScreens";

const villageFairPage = volunteerCashRegisterPage(VILLAGE_FAIR_ID);

const twoLemonades: KeptOrder = { quantities: { [LEMONADE_ID]: 2 }, cups: 0 };

function closedTitle() {
  return screen.getByRole("heading", { level: 1, name: "Caisse bénévoles" });
}

// A volunteer whose order holds 2 « Lemonade 25 cl », while the organizer closes the stand.
async function anOrderOfTwoLemonadesWhenTheStandCloses() {
  const opened = await openTheCashRegister({ kept: twoLemonades });
  await waitForTotal("Total : 4,00 €");
  server.use(...standClosed());
  return opened;
}

// A volunteer coming back, with the session kept on the phone, to the cash register of a closed stand.
async function comingBackToTheClosedStand() {
  storeVolunteerToken(VILLAGE_FAIR_ID);
  server.use(...standClosed());
  const rendered = renderAppAt(villageFairPage);
  await findStandClosed();
  return rendered;
}

describe("The cash register of a closed stand", () => {
  describe("the right code no longer opens it", () => {
    it("reads « Caisse bénévoles » and « La caisse est fermée. »", async () => {
      server.use(...standClosed());
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      expect(await findStandClosed()).toBeInTheDocument();
      expect(closedTitle()).toBeInTheDocument();
    });

    it("no longer asks for the code nor offers « Entrer »", async () => {
      server.use(...standClosed());
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findStandClosed();
      expect(
        screen.queryByRole("textbox", { name: "Code d'accès" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Entrer" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("a volunteer coming back to the cash register", () => {
    it("reads « La caisse est fermée. » instead of the menu", async () => {
      await comingBackToTheClosedStand();

      expect(screen.queryByText("Lemonade 25 cl")).not.toBeInTheDocument();
      expect(screen.queryByText("Crêpe")).not.toBeInTheDocument();
      expect(screen.queryByRole("list", { name: "Carte" })).not.toBeInTheDocument();
    });

    it("keeps the volunteer session, so that coming back again reads the same screen", async () => {
      await comingBackToTheClosedStand();
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBe(VOLUNTEER_TOKEN);
      cleanup();

      renderAppAt(villageFairPage);

      expect(await findStandClosed()).toBeInTheDocument();
    });

    it("offers no action besides the theme toggle", async () => {
      await comingBackToTheClosedStand();

      expect(screen.getAllByRole("button")).toEqual([
        screen.getByRole("button", { name: "Activer le thème sombre" }),
      ]);
    });

    it("stays on the volunteer page, not the organizer login", async () => {
      server.use(...organizerSession({ signedIn: true }));

      await comingBackToTheClosedStand();

      expect(currentPath()).toBe(villageFairPage);
      expect(
        screen.queryByRole("heading", { name: "Connexion organisateur" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("the stand closes during an order", () => {
    it("reads « La caisse est fermée. » once « Crêpe » is added, and no longer the order", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(addButton("Crêpe"));

      expect(await findStandClosed()).toBeInTheDocument();
      expect(
        screen.queryByRole("region", { name: "Commande" }),
      ).not.toBeInTheDocument();
    });

    it("forgets the order kept on the phone", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(addButton("Crêpe"));

      await findStandClosed();
      expect(keptOnThePhone(VILLAGE_FAIR_ID)).toBeNull();
    });

    it("keeps the volunteer session", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(addButton("Crêpe"));

      await findStandClosed();
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBe(VOLUNTEER_TOKEN);
    });

    it("puts the focus on « Caisse bénévoles »", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(addButton("Crêpe"));

      await findStandClosed();
      await waitFor(() => expect(closedTitle()).toHaveFocus());
    });

    it("names the browser tab « Caisse bénévoles – Caisse buvette » again", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(addButton("Crêpe"));

      await findStandClosed();
      await waitFor(() =>
        expect(document.title).toBe("Caisse bénévoles – Caisse buvette"),
      );
    });
  });

  describe("a payment sent after the stand closed records no sale", () => {
    it("reads « La caisse est fermée. », not « Vente enregistrée », when « Espèces » is tapped", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(cashButton());

      expect(await findStandClosed()).toBeInTheDocument();
      expect(requestsTo("POST", payAnOrderInCashPath(VILLAGE_FAIR_ID))).toHaveLength(1);
      expect(
        screen.queryByRole("region", { name: "Commande" }),
      ).not.toBeInTheDocument();
    });

    it("reads « La caisse est fermée. » when « Paiement accepté » is tapped", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(cardButton());
      await user.click(paymentAcceptedButton());

      expect(await findStandClosed()).toBeInTheDocument();
    });

    it("forgets the order and its sale kept on the phone", async () => {
      const { user } = await anOrderOfTwoLemonadesWhenTheStandCloses();

      await user.click(cashButton());

      await findStandClosed();
      expect(keptOnThePhone(VILLAGE_FAIR_ID)).toBeNull();
    });
  });

  describe("once the stand is closed, a sale is no longer cancelled", () => {
    it("closes the dialog and reads « La caisse est fermée. » when the cancellation is confirmed", async () => {
      const { user } = await openTheCashRegister({ kept: twoLemonades });
      await waitForTotal("Total : 4,00 €");
      await user.click(cashButton());
      await findSaleRecorded();
      server.use(...standClosed());
      await user.click(cancelSaleButton());
      await findCancelDialog("Annuler la vente de 4,00 € en espèces ?");

      await user.click(confirmCancellationButton());

      expect(await findStandClosed()).toBeInTheDocument();
      await waitFor(() => expect(queryCancelDialog()).not.toBeInTheDocument());
      expect(screen.queryByText("Vente enregistrée")).not.toBeInTheDocument();
    });
  });
});
