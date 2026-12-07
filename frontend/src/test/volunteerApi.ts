import { delay, http, HttpResponse } from "msw";

// Fakes of the volunteer cash register API, mirroring CashRegisterIntegrationTest of the back.
// Both routes are entry points: the front builds them from the event id of the QR code, without any link.

export const VILLAGE_FAIR_ID = "6f1d0c2e-9b7a-4c55-8e2f-3a1b2c4d5e6f";
export const SUMMER_FESTIVAL_ID = "2b7e4a91-3c5d-4f8e-a1b6-9d0c8e7f6a52";
export const UNKNOWN_EVENT_ID = "00000000-0000-0000-0000-000000000000";

export const VILLAGE_FAIR_ACCESS_CODE = "4821";

export const VOLUNTEER_TOKEN =
  "eyJhbGciOiJIUzI1NiJ9.fake-volunteer-session-village-fair.signature";
const VOLUNTEER_TOKEN_EXPIRES_AT = "2027-06-14T20:00:00Z";

export const volunteerCashRegisterPage = (eventId: string) =>
  `/caisse/${eventId}`;
export const enterTheCashRegisterPath = (eventId: string) =>
  `/api/cash-registers/${eventId}/session`;
export const showTheCashRegisterPath = (eventId: string) =>
  `/api/cash-registers/${eventId}`;

// Not an entry point: the front follows the takeAnOrder link of the cash register, which leads here on the back.
export const takeAnOrderPath = (eventId: string) =>
  `/api/cash-registers/${eventId}/order-total`;

type Link = { href: string; method: "POST" };

export type CashRegisterView = {
  eventName: string;
  menu: { id: string; name: string; priceCents: number }[];
  lendsCups: boolean;
  cupDepositCents: number;
  _links: { takeAnOrder?: Link };
};

export const LEMONADE_ID = "3c9a1f52-7d4e-4b8a-9f61-2e5d7c8b4a10";
export const CREPE_ID = "b4d8e2a6-1c5f-4a9b-8e3d-7a2c6f1b5d30";
// On the menu of another event only.
export const CANDY_FLOSS_ID = "e7c3b9d1-5a2f-4e8c-b6d4-1f9a3c7e2b58";

// What the back answers to a volunteer of the village fair: its name, its menu in order, its cup deposit
// and the link to take an order, nothing of the organizer.
export const villageFairCashRegister: CashRegisterView = {
  eventName: "Village fair",
  menu: [
    { id: LEMONADE_ID, name: "Lemonade 25 cl", priceCents: 200 },
    { id: CREPE_ID, name: "Crêpe", priceCents: 250 },
  ],
  lendsCups: true,
  cupDepositCents: 100,
  _links: {
    takeAnOrder: { href: takeAnOrderPath(VILLAGE_FAIR_ID), method: "POST" },
  },
};

// A stand whose cup deposit is 0: it lends no cups.
export const villageFairWithoutCups: CashRegisterView = {
  ...villageFairCashRegister,
  lendsCups: false,
  cupDepositCents: 0,
};

// A cash register that gives no link to take an order.
export const villageFairWithoutOrders: CashRegisterView = {
  ...villageFairCashRegister,
  _links: {},
};

// The front keeps the volunteer session of each event in localStorage, so that it outlives the tab.
export function storeVolunteerToken(
  eventId: string,
  token: string = VOLUNTEER_TOKEN,
) {
  localStorage.setItem(
    `volunteerSession:${eventId}`,
    JSON.stringify({ token }),
  );
}

export function storedVolunteerToken(eventId: string): string | undefined {
  const stored = localStorage.getItem(`volunteerSession:${eventId}`);
  return stored === null
    ? undefined
    : (JSON.parse(stored) as { token: string }).token;
}

// Every error of the API is an RFC 9457 problem detail.
function problem(
  status: number,
  title: string,
  detail: string,
  instance: string,
  extra: Record<string, unknown> = {},
) {
  return HttpResponse.json(
    { title, status, detail, instance, ...extra },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
}

export type EntryRefusalCode =
  | "WRONG_VOLUNTEER_ACCESS_CODE"
  | "EVENT_NOT_OPEN"
  | "EVENT_NOT_FOUND"
  | "TOO_MANY_WRONG_ACCESS_CODES";

// As DomainExceptionHandler answers each refusal to enter: one code, in `errors`.
function entryRefusal(code: EntryRefusalCode, eventId: string) {
  const problems: Record<
    EntryRefusalCode,
    [status: number, title: string, detail: string]
  > = {
    WRONG_VOLUNTEER_ACCESS_CODE: [
      400,
      "Wrong volunteer access code",
      "The volunteer access code does not match.",
    ],
    EVENT_NOT_OPEN: [
      409,
      "Event not open",
      "The stand of the event is not open.",
    ],
    EVENT_NOT_FOUND: [
      404,
      "Event not found",
      `No event has the id ${eventId}.`,
    ],
    TOO_MANY_WRONG_ACCESS_CODES: [
      429,
      "Too many wrong access codes",
      "Too many wrong access codes were typed: try again in a minute.",
    ],
  };
  const [status, title, detail] = problems[code];
  return problem(status, title, detail, enterTheCashRegisterPath(eventId), {
    errors: [code],
  });
}

// An open stand: its access code lets a volunteer in, any other code is a wrong one.
export function standOpen(
  eventId: string = VILLAGE_FAIR_ID,
  accessCode: string = VILLAGE_FAIR_ACCESS_CODE,
) {
  return http.post(enterTheCashRegisterPath(eventId), async ({ request }) => {
    const body = (await request.json()) as {
      accessCode: string;
      deviceId: string;
    };
    return body.accessCode === accessCode
      ? HttpResponse.json({
          token: VOLUNTEER_TOKEN,
          expiresAt: VOLUNTEER_TOKEN_EXPIRES_AT,
        })
      : entryRefusal("WRONG_VOLUNTEER_ACCESS_CODE", eventId);
  });
}

export function entryRefused(
  code: EntryRefusalCode,
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(enterTheCashRegisterPath(eventId), () =>
    entryRefusal(code, eventId),
  );
}

export function entryFails(
  answer: "serverError" | "networkError",
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(enterTheCashRegisterPath(eventId), () =>
    answer === "serverError"
      ? new HttpResponse(null, { status: 500 })
      : HttpResponse.error(),
  );
}

export function entryPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.post(enterTheCashRegisterPath(eventId), () => delay("infinite"));
}

// Like the back: the cash register answers 401 unless the request carries the volunteer session of this event.
const volunteerSessionRequired = (
  eventId: string,
  instance: string = showTheCashRegisterPath(eventId),
) =>
  new HttpResponse(
    JSON.stringify({
      title: "Volunteer session required",
      status: 401,
      detail: "Enter the cash register with the volunteer access code.",
      instance,
    }),
    {
      status: 401,
      headers: {
        "Content-Type": "application/problem+json",
        "WWW-Authenticate": "Bearer",
      },
    },
  );

export function cashRegisterShown(
  eventId: string = VILLAGE_FAIR_ID,
  view: CashRegisterView = villageFairCashRegister,
) {
  return http.get(showTheCashRegisterPath(eventId), ({ request }) =>
    request.headers.get("Authorization") === `Bearer ${VOLUNTEER_TOKEN}`
      ? HttpResponse.json(view)
      : volunteerSessionRequired(eventId),
  );
}

// A kept token the back no longer accepts: expired, tampered with, or of another event.
export function cashRegisterSessionRefused(eventId: string = VILLAGE_FAIR_ID) {
  return http.get(showTheCashRegisterPath(eventId), () =>
    volunteerSessionRequired(eventId),
  );
}

export function cashRegisterNotFound(eventId: string = VILLAGE_FAIR_ID) {
  return http.get(showTheCashRegisterPath(eventId), () =>
    problem(
      404,
      "Event not found",
      `No event has the id ${eventId}.`,
      showTheCashRegisterPath(eventId),
      {
        errors: ["EVENT_NOT_FOUND"],
      },
    ),
  );
}

export function cashRegisterLoadFailsOnce(
  answer: "serverError" | "networkError",
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.get(
    showTheCashRegisterPath(eventId),
    () =>
      answer === "serverError"
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.error(),
    { once: true },
  );
}

export function cashRegisterPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.get(showTheCashRegisterPath(eventId), () => delay("infinite"));
}

// The order in progress, as the front keeps it on the phone for each event.
export type KeptOrder = { quantities: Record<string, number>; cups: number };

export function keepOrderOnThePhone(eventId: string, order: KeptOrder) {
  localStorage.setItem(`volunteerOrder:${eventId}`, JSON.stringify(order));
}

// An order forgotten, or emptied, reads as the empty order.
export function keptOrderOnThePhone(eventId: string): KeptOrder {
  const kept = localStorage.getItem(`volunteerOrder:${eventId}`);
  return kept === null
    ? { quantities: {}, cups: 0 }
    : (JSON.parse(kept) as KeptOrder);
}

export type OrderRefusalCode =
  | "MENU_ITEM_NOT_FOUND"
  | "STAND_LENDS_NO_CUPS"
  | "INVALID_QUANTITY"
  | "INVALID_CUP_COUNT"
  | "EVENT_NOT_FOUND"
  | "EVENT_NOT_OPEN";

// As DomainExceptionHandler answers each refusal to take an order (CashRegisterIntegrationTest of the back).
function orderRefusal(code: OrderRefusalCode, path: string, detail?: string) {
  const problems: Record<
    OrderRefusalCode,
    [status: number, title: string, detail: string]
  > = {
    MENU_ITEM_NOT_FOUND: [
      404,
      "Menu item not found",
      "The menu has no item with the id of the order.",
    ],
    STAND_LENDS_NO_CUPS: [
      400,
      "Stand lends no cups",
      "The stand lends no cups: its cup deposit is 0.",
    ],
    INVALID_QUANTITY: [
      400,
      "Invalid quantity",
      "An item of an order counts at least 1.",
    ],
    INVALID_CUP_COUNT: [
      400,
      "Invalid cup count",
      "The number of cups of an order cannot be negative.",
    ],
    EVENT_NOT_FOUND: [
      404,
      "Event not found",
      "No event has the id of the cash register.",
    ],
    EVENT_NOT_OPEN: [
      409,
      "Event not open",
      "The stand of the event is not open.",
    ],
  };
  const [status, title, defaultDetail] = problems[code];
  return problem(status, title, detail ?? defaultDetail, path, {
    errors: [code],
  });
}

type OrderView = {
  lines: {
    menuItemId: string;
    name: string;
    priceCents: number;
    quantity: number;
    amountCents: number;
  }[];
  cups: number;
  cupDepositCents: number;
  cupDepositTotalCents: number;
  totalCents: number;
};

// Prices the order as the back does, refusals included: the screen only shows what comes back.
function priceTheOrder(view: CashRegisterView, order: KeptOrder, path: string) {
  for (const [menuItemId, quantity] of Object.entries(order.quantities)) {
    if (!view.menu.some((item) => item.id === menuItemId)) {
      return orderRefusal(
        "MENU_ITEM_NOT_FOUND",
        path,
        `The menu has no item with the id ${menuItemId}.`,
      );
    }
    if (quantity < 1) return orderRefusal("INVALID_QUANTITY", path);
  }
  if (order.cups < 0) return orderRefusal("INVALID_CUP_COUNT", path);
  if (order.cups > 0 && !view.lendsCups)
    return orderRefusal("STAND_LENDS_NO_CUPS", path);
  const lines = view.menu
    .filter((item) => order.quantities[item.id] !== undefined)
    .map((item) => {
      const quantity = order.quantities[item.id];
      return {
        menuItemId: item.id,
        name: item.name,
        priceCents: item.priceCents,
        quantity,
        amountCents: item.priceCents * quantity,
      };
    });
  const cupDepositTotalCents = view.cupDepositCents * order.cups;
  const body: OrderView = {
    lines,
    cups: order.cups,
    cupDepositCents: view.cupDepositCents,
    cupDepositTotalCents,
    totalCents:
      lines.reduce((total, line) => total + line.amountCents, 0) +
      cupDepositTotalCents,
  };
  return HttpResponse.json(body);
}

// Takes any order sent with the volunteer session to where the link of `view` leads.
export function orderTaken(
  view: CashRegisterView = villageFairCashRegister,
  eventId: string = VILLAGE_FAIR_ID,
) {
  const path = view._links.takeAnOrder?.href ?? takeAnOrderPath(eventId);
  return http.post(path, async ({ request }) => {
    if (request.headers.get("Authorization") !== `Bearer ${VOLUNTEER_TOKEN}`) {
      return volunteerSessionRequired(eventId, path);
    }
    return priceTheOrder(view, (await request.json()) as KeptOrder, path);
  });
}

// Holds back the answer to each order that `matches`, until `release()`: lets a later order be answered first.
export function orderAnsweredLate(
  matches: (order: KeptOrder) => boolean,
  view: CashRegisterView = villageFairCashRegister,
  eventId: string = VILLAGE_FAIR_ID,
) {
  const path = view._links.takeAnOrder?.href ?? takeAnOrderPath(eventId);
  const held: (() => void)[] = [];
  const answered: Promise<void>[] = [];
  const handler = http.post(path, async ({ request }) => {
    const order = (await request.clone().json()) as KeptOrder;
    if (!matches(order)) return undefined;
    let answerSent: () => void = () => {};
    answered.push(new Promise((resolve) => (answerSent = resolve)));
    await new Promise<void>((resolve) => held.push(resolve));
    answerSent();
    return priceTheOrder(view, order, path);
  });
  async function release() {
    held.splice(0).forEach((answer) => answer());
    await Promise.all(answered);
    // The late answer must change nothing on screen, so there is nothing to wait for: let the screen read it first.
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return { handler, release };
}

export function orderPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.post(takeAnOrderPath(eventId), () => delay("infinite"));
}

export function orderFailsOnce(
  answer: "serverError" | "networkError",
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(
    takeAnOrderPath(eventId),
    () =>
      answer === "serverError"
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.error(),
    { once: true },
  );
}

export function orderRefusedOnce(
  code: OrderRefusalCode,
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(
    takeAnOrderPath(eventId),
    () => orderRefusal(code, takeAnOrderPath(eventId)),
    { once: true },
  );
}

// A kept token the back no longer accepts, refused once the cash register is already shown.
export function orderSessionRefusedOnce(eventId: string = VILLAGE_FAIR_ID) {
  return http.post(
    takeAnOrderPath(eventId),
    () => volunteerSessionRequired(eventId, takeAnOrderPath(eventId)),
    {
      once: true,
    },
  );
}
