import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { organizerSession } from "../test/organizerApi";
import { currentPath, renderAppAt } from "../test/renderApp";
import {
  lastRequestTo,
  requestsSent,
  requestsTo,
  server,
} from "../test/server";
import {
  cashRegisterLoadFailsOnce,
  cashRegisterNotFound,
  cashRegisterPending,
  cashRegisterSessionRefused,
  cashRegisterShown,
  enterTheCashRegisterPath,
  orderTaken,
  entryFails,
  entryPending,
  entryRefused,
  showTheCashRegisterPath,
  standOpen,
  storedVolunteerToken,
  storeVolunteerToken,
  SUMMER_FESTIVAL_ID,
  VILLAGE_FAIR_ACCESS_CODE,
  VILLAGE_FAIR_ID,
  villageFairWithoutOrders,
  volunteerCashRegisterPage,
  VOLUNTEER_TOKEN,
} from "../test/volunteerApi";
import {
  accessCodeField,
  enterButton,
  enterWith,
  findCashRegisterTitle,
  findEntryTitle,
  menuLines,
} from "../test/volunteerScreens";

// The address the QR code of the open village fair leads to.
const villageFairPage = volunteerCashRegisterPage(VILLAGE_FAIR_ID);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const phoneIdentifierOf = (request: Request) =>
  request.headers.get("X-Device-Id");

describe("Volunteer cash register page", () => {
  describe("before entering", () => {
    it('is titled "Caisse bénévoles"', async () => {
      renderAppAt(villageFairPage);

      expect(await findEntryTitle()).toBeInTheDocument();
    });

    it('names the browser tab "Caisse bénévoles – Caisse buvette"', async () => {
      renderAppAt(villageFairPage);

      await waitFor(() =>
        expect(document.title).toBe("Caisse bénévoles – Caisse buvette"),
      );
    });

    it("asks for the access code with the numeric keyboard of the phone", async () => {
      renderAppAt(villageFairPage);

      await findEntryTitle();
      expect(accessCodeField()).toHaveAttribute("inputmode", "numeric");
    });

    it("calls no API while no volunteer session is kept for the event", async () => {
      renderAppAt(villageFairPage);

      await findEntryTitle();
      expect(requestsSent()).toEqual([]);
    });

    it("opens without logging in as the organizer", async () => {
      renderAppAt(villageFairPage);

      await findEntryTitle();
      expect(currentPath()).toBe(villageFairPage);
      expect(
        screen.queryByRole("heading", { name: "Connexion organisateur" }),
      ).not.toBeInTheDocument();
    });

    it("gives the theme toggle a 56 px touch target", async () => {
      renderAppAt(villageFairPage);

      await findEntryTitle();
      expect(
        screen.getByRole("button", { name: "Activer le thème sombre" }),
      ).toHaveStyle({
        width: "56px",
        height: "56px",
      });
    });

    it('gives "Entrer" a 56 px touch target', async () => {
      renderAppAt(villageFairPage);

      await findEntryTitle();
      expect(enterButton()).toHaveStyle({ minHeight: "56px" });
    });
  });

  describe("entering with the access code", () => {
    beforeEach(() =>
      server.use(
        standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE),
        cashRegisterShown(),
        orderTaken(),
      ),
    );

    it("opens the cash register of the event with the right code", async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      expect(await findCashRegisterTitle("Village fair")).toBeInTheDocument();
    });

    it("puts the focus on the name of the event once in the cash register", async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      const title = await findCashRegisterTitle("Village fair");
      await waitFor(() => expect(title).toHaveFocus());
    });

    it("names the browser tab after the event once in the cash register", async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      await waitFor(() =>
        expect(document.title).toBe("Village fair – Caisse buvette"),
      );
    });

    it('shows the menu under "Carte", in the order of the API, with the prices it gives', async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      expect(
        screen.getByRole("heading", { level: 2, name: "Carte" }),
      ).toBeInTheDocument();
      const [lemonade, crepe, ...others] = menuLines();
      expect(others).toEqual([]);
      expect(within(lemonade).getByText("Lemonade 25 cl")).toBeInTheDocument();
      expect(within(lemonade).getByText("2,00 €")).toBeInTheDocument();
      expect(within(crepe).getByText("Crêpe")).toBeInTheDocument();
      expect(within(crepe).getByText("2,50 €")).toBeInTheDocument();
    });

    it("no longer shows the access code once in the cash register", async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      expect(
        screen.queryByText(new RegExp(VILLAGE_FAIR_ACCESS_CODE)),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("textbox", { name: "Code d'accès" }),
      ).not.toBeInTheDocument();
    });

    it("offers no action besides the theme toggle when the cash register gives no link to take an order", async () => {
      server.use(cashRegisterShown(VILLAGE_FAIR_ID, villageFairWithoutOrders));
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      expect(screen.getAllByRole("button")).toEqual([
        screen.getByRole("button", { name: "Activer le thème sombre" }),
      ]);
    });

    it("sends the code as typed, a leading zero included, alone in the body", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, "0482"));
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, "0482");

      await findCashRegisterTitle("Village fair");
      const entry = lastRequestTo(
        "POST",
        enterTheCashRegisterPath(VILLAGE_FAIR_ID),
      );
      expect(await entry.json()).toEqual({ accessCode: "0482" });
    });

    it("sends the identifier of the phone in the X-Device-Id header", async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      expect(
        phoneIdentifierOf(
          lastRequestTo("POST", enterTheCashRegisterPath(VILLAGE_FAIR_ID)),
        ),
      ).toMatch(UUID);
    });

    it("reads the cash register with the volunteer session token received", async () => {
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await findCashRegisterTitle("Village fair");
      expect(
        lastRequestTo(
          "GET",
          showTheCashRegisterPath(VILLAGE_FAIR_ID),
        ).headers.get("Authorization"),
      ).toBe(`Bearer ${VOLUNTEER_TOKEN}`);
    });

    it('disables "Entrer", labelled "Vérification…", while the code is checked', async () => {
      server.use(entryPending());
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      expect(
        await screen.findByRole("button", { name: "Vérification…" }),
      ).toBeDisabled();
    });
  });

  describe("the phone", () => {
    beforeEach(() => server.use(entryRefused("WRONG_VOLUNTEER_ACCESS_CODE")));
    afterEach(() => vi.restoreAllMocks());

    it("sends the same phone identifier with every code typed on this browser", async () => {
      const { user } = renderAppAt(villageFairPage);
      await enterWith(user, "1234");
      await screen.findByText("Code incorrect.");

      await user.type(accessCodeField(), "5678");
      await user.click(enterButton());

      await waitFor(() =>
        expect(
          requestsTo("POST", enterTheCashRegisterPath(VILLAGE_FAIR_ID)),
        ).toHaveLength(2),
      );
      const [first, second] = requestsTo(
        "POST",
        enterTheCashRegisterPath(VILLAGE_FAIR_ID),
      ).map(phoneIdentifierOf);
      expect(first).toMatch(UUID);
      expect(second).toBe(first);
    });

    it("keeps the phone identifier when the page is opened again, even after the tab was closed", async () => {
      const first = renderAppAt(villageFairPage);
      await enterWith(first.user, "1234");
      await screen.findByText("Code incorrect.");
      cleanup();
      sessionStorage.clear();

      const second = renderAppAt(villageFairPage);
      await enterWith(second.user, "5678");
      await screen.findByText("Code incorrect.");

      const [before, after] = requestsTo(
        "POST",
        enterTheCashRegisterPath(VILLAGE_FAIR_ID),
      ).map(phoneIdentifierOf);
      expect(before).toMatch(UUID);
      expect(after).toBe(before);
    });

    it("draws a phone identifier even when the page is served over plain HTTP, where crypto.randomUUID is missing", async () => {
      vi.spyOn(crypto, "randomUUID").mockImplementation(() => {
        throw new TypeError(
          "crypto.randomUUID is not available outside a secure context",
        );
      });
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, "1234");
      await screen.findByText("Code incorrect.");

      const [request] = requestsTo(
        "POST",
        enterTheCashRegisterPath(VILLAGE_FAIR_ID),
      );
      expect(phoneIdentifierOf(request)).toMatch(UUID);
    });
  });

  describe("a refused code", () => {
    it('says "Code incorrect." under the field when the code is wrong', async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, "1234");

      await screen.findByText("Code incorrect.");
      expect(accessCodeField()).toHaveAccessibleDescription("Code incorrect.");
      expect(accessCodeField()).toBeInvalid();
    });

    it("empties the field and puts the focus back on it when the code is wrong", async () => {
      server.use(standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE));
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, "1234");

      await screen.findByText("Code incorrect.");
      expect(accessCodeField()).toHaveValue("");
      await waitFor(() => expect(accessCodeField()).toHaveFocus());
    });

    it("lets the volunteer in with the right code after a wrong one", async () => {
      server.use(
        standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE),
        cashRegisterShown(),
        orderTaken(),
      );
      const { user } = renderAppAt(villageFairPage);
      await enterWith(user, "1234");
      await screen.findByText("Code incorrect.");

      await user.type(accessCodeField(), VILLAGE_FAIR_ACCESS_CODE);
      await user.click(enterButton());

      expect(await findCashRegisterTitle("Village fair")).toBeInTheDocument();
    });

    it.each([
      ["EVENT_NOT_OPEN", "La buvette n'est pas encore ouverte."],
      ["EVENT_NOT_FOUND", "Cette caisse n'existe pas."],
      [
        "TOO_MANY_WRONG_ACCESS_CODES",
        "Trop d'essais. Réessayez dans une minute.",
      ],
    ] as const)(
      'says the refusal %s in a banner: "%s"',
      async (code, message) => {
        server.use(entryRefused(code));
        const { user } = renderAppAt(villageFairPage);

        await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

        expect(await screen.findByRole("alert")).toHaveTextContent(message);
      },
    );

    it.each([
      "EVENT_NOT_OPEN",
      "EVENT_NOT_FOUND",
      "TOO_MANY_WRONG_ACCESS_CODES",
    ] as const)("keeps the typed code after the refusal %s", async (code) => {
      server.use(entryRefused(code));
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await screen.findByRole("alert");
      expect(accessCodeField()).toHaveValue(VILLAGE_FAIR_ACCESS_CODE);
    });

    it.each([
      ["the server fails", "serverError"],
      ["the server cannot be reached", "networkError"],
    ] as const)(
      'says "Impossible de joindre le serveur. Réessayez." when %s',
      async (_, answer) => {
        server.use(entryFails(answer));
        const { user } = renderAppAt(villageFairPage);

        await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

        expect(await screen.findByRole("alert")).toHaveTextContent(
          "Impossible de joindre le serveur. Réessayez.",
        );
      },
    );

    it("keeps the typed code when the server cannot be reached", async () => {
      server.use(entryFails("networkError"));
      const { user } = renderAppAt(villageFairPage);

      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);

      await screen.findByRole("alert");
      expect(accessCodeField()).toHaveValue(VILLAGE_FAIR_ACCESS_CODE);
    });
  });

  describe("coming back", () => {
    it("shows the cash register again without the code, after the tab was closed", async () => {
      server.use(
        standOpen(VILLAGE_FAIR_ID, VILLAGE_FAIR_ACCESS_CODE),
        cashRegisterShown(),
        orderTaken(),
      );
      const { user } = renderAppAt(villageFairPage);
      await enterWith(user, VILLAGE_FAIR_ACCESS_CODE);
      await findCashRegisterTitle("Village fair");
      cleanup();
      sessionStorage.clear();

      renderAppAt(villageFairPage);

      expect(await findCashRegisterTitle("Village fair")).toBeInTheDocument();
      expect(
        requestsTo("POST", enterTheCashRegisterPath(VILLAGE_FAIR_ID)),
      ).toHaveLength(1);
    });

    it("reads the cash register with the kept volunteer session token", async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      server.use(cashRegisterShown(), orderTaken());

      renderAppAt(villageFairPage);

      await findCashRegisterTitle("Village fair");
      expect(
        lastRequestTo(
          "GET",
          showTheCashRegisterPath(VILLAGE_FAIR_ID),
        ).headers.get("Authorization"),
      ).toBe(`Bearer ${VOLUNTEER_TOKEN}`);
    });

    it('says "Chargement de la caisse…" while the cash register is read', async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      server.use(cashRegisterPending());

      renderAppAt(villageFairPage);

      expect(await screen.findByRole("status")).toHaveTextContent(
        "Chargement de la caisse…",
      );
    });

    it('says "Votre accès a expiré, saisissez à nouveau le code." when the kept session is refused', async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      server.use(cashRegisterSessionRefused());

      renderAppAt(villageFairPage);

      // The loading status comes first: wait until the status says the access expired.
      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(
          "Votre accès a expiré, saisissez à nouveau le code.",
        ),
      );
      expect(accessCodeField()).toHaveValue("");
    });

    it("forgets the kept session once refused", async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      server.use(cashRegisterSessionRefused());

      renderAppAt(villageFairPage);

      await screen.findByText(
        "Votre accès a expiré, saisissez à nouveau le code.",
      );
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBeUndefined();
    });

    it("stays on the volunteer page, not the organizer login, when the kept session is refused", async () => {
      server.use(
        ...organizerSession({ signedIn: true }),
        cashRegisterSessionRefused(),
      );
      storeVolunteerToken(VILLAGE_FAIR_ID);

      renderAppAt(villageFairPage);

      await screen.findByText(
        "Votre accès a expiré, saisissez à nouveau le code.",
      );
      expect(currentPath()).toBe(villageFairPage);
      expect(
        screen.queryByRole("heading", { name: "Connexion organisateur" }),
      ).not.toBeInTheDocument();
    });

    it("asks for the code of another event, whose cash register the kept session does not open", async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);

      renderAppAt(volunteerCashRegisterPage(SUMMER_FESTIVAL_ID));

      await findEntryTitle();
      expect(accessCodeField()).toBeInTheDocument();
      expect(requestsSent()).toEqual([]);
    });

    it('says "Cette caisse n\'existe pas." and forgets the kept session when the event is gone', async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      server.use(cashRegisterNotFound());

      renderAppAt(villageFairPage);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Cette caisse n'existe pas.",
      );
      expect(storedVolunteerToken(VILLAGE_FAIR_ID)).toBeUndefined();
    });

    it.each([
      ["the server fails", "serverError"],
      ["the server cannot be reached", "networkError"],
    ] as const)(
      'says "Impossible de joindre le serveur. Réessayez." when %s while the cash register is read',
      async (_, answer) => {
        storeVolunteerToken(VILLAGE_FAIR_ID);
        server.use(
          cashRegisterLoadFailsOnce(answer),
          cashRegisterShown(),
          orderTaken(),
        );

        renderAppAt(villageFairPage);

        expect(await screen.findByRole("alert")).toHaveTextContent(
          "Impossible de joindre le serveur. Réessayez.",
        );
      },
    );

    it('shows the cash register after "Réessayer" once the server answers again', async () => {
      storeVolunteerToken(VILLAGE_FAIR_ID);
      server.use(
        cashRegisterLoadFailsOnce("networkError"),
        cashRegisterShown(),
        orderTaken(),
      );
      const { user } = renderAppAt(villageFairPage);

      await user.click(
        await screen.findByRole("button", { name: "Réessayer" }),
      );

      expect(await findCashRegisterTitle("Village fair")).toBeInTheDocument();
    });
  });
});
