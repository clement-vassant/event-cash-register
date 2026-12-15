import { delay, http, HttpResponse } from "msw";
import type * as schema from "../api/schema";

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

export type Link = schema.Link;

// Not entry points either: the front follows the payAnOrderInCash and payAnOrderByCard links of the priced order.
export const payAnOrderInCashPath = (eventId: string) =>
  `/api/cash-registers/${eventId}/sales/cash`;
export const payAnOrderByCardPath = (eventId: string) =>
  `/api/cash-registers/${eventId}/sales/card`;

// Not an entry point either: the front follows the cancelASale link of the sale just recorded.
export const cancelASalePath = (eventId: string, saleId: string) =>
  `/api/cash-registers/${eventId}/sales/${saleId}`;

export type SaleView = schema.SaleResponse;

// Not an entry point either: the front follows the returnCups link of the cash register.
export const returnCupsPath = (eventId: string) =>
  `/api/cash-registers/${eventId}/cup-returns`;

export type ReturnCupsBody = schema.ReturnCupsBody;
export type CupReturnView = schema.CupReturnResponse;

// The payments a stand offers for an order that holds something: one link per payment method.
export type PaymentLinks = schema.OrderLinks;

export const cashAndCard = (
  eventId: string = VILLAGE_FAIR_ID,
): PaymentLinks => ({
  payAnOrderInCash: { href: payAnOrderInCashPath(eventId), method: "POST" },
  payAnOrderByCard: { href: payAnOrderByCardPath(eventId), method: "POST" },
});

// A stand without a payment terminal.
export const cashOnly = (eventId: string = VILLAGE_FAIR_ID): PaymentLinks => ({
  payAnOrderInCash: cashAndCard(eventId).payAnOrderInCash,
});

export const cardOnly = (eventId: string = VILLAGE_FAIR_ID): PaymentLinks => ({
  payAnOrderByCard: cashAndCard(eventId).payAnOrderByCard,
});

export type CashRegisterView = schema.CashRegisterResponse;

export const LEMONADE_ID = "3c9a1f52-7d4e-4b8a-9f61-2e5d7c8b4a10";
export const CREPE_ID = "b4d8e2a6-1c5f-4a9b-8e3d-7a2c6f1b5d30";
// On the menu of another event only.
export const CANDY_FLOSS_ID = "e7c3b9d1-5a2f-4e8c-b6d4-1f9a3c7e2b58";

// What the back answers to a volunteer of the village fair: its name, its menu in order, its cup deposit,
// the link to take an order and, as it lends cups, the link to return cups; nothing of the organizer.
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
    returnCups: { href: returnCupsPath(VILLAGE_FAIR_ID), method: "POST" },
  },
};

// A stand whose cup deposit is 0: it lends no cups, so the back gives no link to return any.
export const villageFairWithoutCups: CashRegisterView = {
  ...villageFairCashRegister,
  lendsCups: false,
  cupDepositCents: 0,
  _links: { takeAnOrder: villageFairCashRegister._links.takeAnOrder },
};

// A stand that lends cups, whose cash register gives no link to return cups.
export const villageFairWithoutCupReturns: CashRegisterView = {
  ...villageFairCashRegister,
  _links: { takeAnOrder: villageFairCashRegister._links.takeAnOrder },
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

// As CashRegisterIntegrationTest expects every route of a closed stand to refuse.
const STAND_CLOSED_PROBLEM: [status: number, title: string, detail: string] = [
  409,
  "Stand closed",
  "The stand of the event is closed.",
];

export type EntryRefusalCode =
  | "WRONG_VOLUNTEER_ACCESS_CODE"
  | "EVENT_NOT_OPEN"
  | "EVENT_NOT_FOUND"
  | "TOO_MANY_WRONG_ACCESS_CODES"
  | "STAND_CLOSED";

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
    STAND_CLOSED: STAND_CLOSED_PROBLEM,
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
    const body = (await request.json()) as { accessCode: string };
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
  | "EVENT_NOT_OPEN"
  | "STAND_CLOSED";

// Paying an order is refused as taking it is, and for these two reasons more.
export type SaleRefusalCode =
  | OrderRefusalCode
  | "NOTHING_TO_PAY"
  | "SALE_ALREADY_RECORDED"
  | "SALE_CANCELLED";

// As DomainExceptionHandler answers each refusal to take or to pay an order (CashRegisterIntegrationTest of the back).
function orderRefusal(code: SaleRefusalCode, path: string, detail?: string) {
  const problems: Record<
    SaleRefusalCode,
    [status: number, title: string, detail: string]
  > = {
    NOTHING_TO_PAY: [
      400,
      "Nothing to pay",
      "An empty order has nothing to pay.",
    ],
    SALE_ALREADY_RECORDED: [
      409,
      "Sale already recorded",
      "Another order was already paid under this sale id.",
    ],
    SALE_CANCELLED: [
      409,
      "Sale cancelled",
      "This sale is cancelled: its order is paid again as a new sale.",
    ],
    MENU_ITEM_NOT_FOUND: [
      404,
      "Menu item not found",
      "The menu has no item with the id of the order.",
    ],
    STAND_LENDS_NO_CUPS: [
      400,
      "Stand lends no cups",
      "The stand lends no cups.",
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
    STAND_CLOSED: STAND_CLOSED_PROBLEM,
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
  _links: PaymentLinks;
};

const isEmpty = (order: KeptOrder) =>
  Object.keys(order.quantities).length === 0 && order.cups === 0;

// Prices the order as the back does, refusals included: the screen only shows what comes back.
// An empty order has nothing to pay: it carries no link.
function priceTheOrder(
  view: CashRegisterView,
  order: KeptOrder,
  path: string,
  payments: PaymentLinks,
) {
  const priced = totalOf(view, order, path);
  if (priced instanceof Response) return priced;
  const body: OrderView = {
    ...priced,
    _links: isEmpty(order) ? {} : payments,
  };
  return HttpResponse.json(body);
}

function totalOf(
  view: CashRegisterView,
  order: KeptOrder,
  path: string,
): Omit<OrderView, "_links"> | Response {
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
  return {
    lines,
    cups: order.cups,
    cupDepositCents: view.cupDepositCents,
    cupDepositTotalCents,
    totalCents:
      lines.reduce((total, line) => total + line.amountCents, 0) +
      cupDepositTotalCents,
  };
}

// Takes any order sent with the volunteer session to where the link of `view` leads,
// and offers `payments` for an order that holds something.
export function orderTaken(
  view: CashRegisterView = villageFairCashRegister,
  eventId: string = VILLAGE_FAIR_ID,
  payments: PaymentLinks = cashAndCard(eventId),
) {
  const path = view._links.takeAnOrder?.href ?? takeAnOrderPath(eventId);
  return http.post(path, async ({ request }) => {
    if (request.headers.get("Authorization") !== `Bearer ${VOLUNTEER_TOKEN}`) {
      return volunteerSessionRequired(eventId, path);
    }
    return priceTheOrder(
      view,
      (await request.json()) as KeptOrder,
      path,
      payments,
    );
  });
}

// Holds back the answer to each order that `matches`, until `release()`: lets a later order be answered first.
export function orderAnsweredLate(
  matches: (order: KeptOrder) => boolean,
  view: CashRegisterView = villageFairCashRegister,
  eventId: string = VILLAGE_FAIR_ID,
  payments: PaymentLinks = cashAndCard(eventId),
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
    return priceTheOrder(view, order, path, payments);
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

// Whatever the phone keeps for the order of an event, as written: the order and, once a payment was tried, its sale id.
export function keptOnThePhone(eventId: string): unknown {
  const kept = localStorage.getItem(`volunteerOrder:${eventId}`);
  return kept === null ? null : JSON.parse(kept);
}

// An order kept with the sale of a payment already tried; `sale` is written as given, readable or not.
export function keepSaleOnThePhone(
  eventId: string,
  order: KeptOrder,
  sale: unknown,
) {
  localStorage.setItem(
    `volunteerOrder:${eventId}`,
    JSON.stringify({ ...order, sale }),
  );
}

export type PaymentMethod = "CASH" | "CARD";

export type RecordedSale = KeptOrder & {
  id: string;
  totalCents: number;
  paymentMethod: PaymentMethod;
};

function sameOrder(one: KeptOrder, other: KeptOrder) {
  const items = Object.keys(one.quantities);
  return (
    one.cups === other.cups &&
    items.length === Object.keys(other.quantities).length &&
    items.every((id) => one.quantities[id] === other.quantities[id])
  );
}

export type CancellationRefusalCode =
  | "SALE_NOT_FOUND"
  | "SALE_ALREADY_CANCELLED"
  | "STAND_CLOSED";

// As DomainExceptionHandler answers each refusal to cancel a sale (CashRegisterIntegrationTest of the back).
function cancellationRefusal(code: CancellationRefusalCode, path: string) {
  const problems: Record<
    CancellationRefusalCode,
    [status: number, title: string, detail: string]
  > = {
    SALE_NOT_FOUND: [404, "Sale not found", "This sale does not exist."],
    SALE_ALREADY_CANCELLED: [
      409,
      "Sale already cancelled",
      "This sale is already cancelled.",
    ],
    STAND_CLOSED: STAND_CLOSED_PROBLEM,
  };
  const [status, title, detail] = problems[code];
  return problem(status, title, detail, path, { errors: [code] });
}

const routeOf = {
  GET: http.get,
  POST: http.post,
  PUT: http.put,
  PATCH: http.patch,
  DELETE: http.delete,
};

// The link a recorded sale carries to cancel it, as the back gives it.
export const cancelASaleLinkOfTheBack =
  (eventId: string = VILLAGE_FAIR_ID) =>
  (saleId: string): Link => ({
    href: cancelASalePath(eventId, saleId),
    method: "DELETE",
  });

// Records the sales as the back does: an order sent to the link of a payment method becomes a sale under the id
// drawn by the phone; the same order paid again the same way is answered the same sale, without a second one;
// another order, or the other payment method, under a recorded id is refused.
// Each sale carries the link to cancel it, and cancels as the back does: a cancelled sale stays recorded, carries
// no link, refuses to be cancelled again, and refuses any payment under its id.
export function salesRecorded(
  view: CashRegisterView = villageFairCashRegister,
  eventId: string = VILLAGE_FAIR_ID,
  payments: PaymentLinks = cashAndCard(eventId),
  cancelASaleLink: (saleId: string) => Link = cancelASaleLinkOfTheBack(eventId),
) {
  const sales: RecordedSale[] = [];
  const cancelledIds = new Set<string>();
  // The route of the link, whatever the sale.
  const cancellationRoute = cancelASaleLink(":saleId");
  const routes: [path: string, paymentMethod: PaymentMethod][] = [];
  if (payments.payAnOrderInCash !== undefined)
    routes.push([payments.payAnOrderInCash.href, "CASH"]);
  if (payments.payAnOrderByCard !== undefined)
    routes.push([payments.payAnOrderByCard.href, "CARD"]);

  async function pay(
    request: Request,
    path: string,
    paymentMethod: PaymentMethod,
  ): Promise<Response> {
    if (request.headers.get("Authorization") !== `Bearer ${VOLUNTEER_TOKEN}`) {
      return volunteerSessionRequired(eventId, path);
    }
    const { saleId, quantities, cups } = (await request.json()) as KeptOrder & {
      saleId: string;
    };
    const order = { quantities, cups };
    const priced = totalOf(view, order, path);
    if (priced instanceof Response) return priced;
    if (isEmpty(order)) return orderRefusal("NOTHING_TO_PAY", path);
    let sale = sales.find((recorded) => recorded.id === saleId);
    if (sale === undefined) {
      sale = {
        id: saleId,
        totalCents: priced.totalCents,
        paymentMethod,
        ...order,
      };
      sales.push(sale);
    } else if (cancelledIds.has(sale.id)) {
      return orderRefusal("SALE_CANCELLED", path);
    } else if (
      sale.paymentMethod !== paymentMethod ||
      !sameOrder(sale, order)
    ) {
      return orderRefusal("SALE_ALREADY_RECORDED", path);
    }
    const body: SaleView = {
      id: sale.id,
      totalCents: sale.totalCents,
      paymentMethod: sale.paymentMethod,
      _links: { cancelASale: cancelASaleLink(sale.id) },
    };
    return HttpResponse.json(body, { status: 201 });
  }

  function cancel(request: Request, saleId: string): Response {
    const path = new URL(request.url).pathname;
    if (request.headers.get("Authorization") !== `Bearer ${VOLUNTEER_TOKEN}`) {
      return volunteerSessionRequired(eventId, path);
    }
    const sale = sales.find((recorded) => recorded.id === saleId);
    if (sale === undefined) return cancellationRefusal("SALE_NOT_FOUND", path);
    if (cancelledIds.has(sale.id))
      return cancellationRefusal("SALE_ALREADY_CANCELLED", path);
    cancelledIds.add(sale.id);
    const body: SaleView = {
      id: sale.id,
      totalCents: sale.totalCents,
      paymentMethod: sale.paymentMethod,
      _links: {},
    };
    return HttpResponse.json(body);
  }

  return {
    handlers: [
      ...routes.map(([path, paymentMethod]) =>
        http.post(path, ({ request }) => pay(request, path, paymentMethod)),
      ),
      routeOf[cancellationRoute.method](
        cancellationRoute.href,
        ({ request, params }) => cancel(request, String(params.saleId)),
      ),
    ],
    // The next payment is recorded, but its answer never reaches the phone.
    answerLostOnce: (
      path: string = payAnOrderInCashPath(eventId),
      paymentMethod: PaymentMethod = "CASH",
    ) =>
      http.post(
        path,
        async ({ request }) => {
          await pay(request, path, paymentMethod);
          return HttpResponse.error();
        },
        { once: true },
      ),
    // The next payment is recorded, but the sale answered carries no link to cancel it.
    recordedWithoutCancelLinkOnce: (
      path: string = payAnOrderInCashPath(eventId),
      paymentMethod: PaymentMethod = "CASH",
    ) =>
      http.post(
        path,
        async ({ request }) => {
          const answer = await pay(request, path, paymentMethod);
          if (answer.status !== 201) return answer;
          const sale = (await answer.json()) as SaleView;
          return HttpResponse.json({ ...sale, _links: {} }, { status: 201 });
        },
        { once: true },
      ),
    // The next cancellation cancels the sale, but its answer never reaches the phone.
    cancellationAnswerLostOnce: () =>
      routeOf[cancellationRoute.method](
        cancellationRoute.href,
        ({ request, params }) => {
          cancel(request, String(params.saleId));
          return HttpResponse.error();
        },
        { once: true },
      ),
    // Every sale, cancelled or not: a cancelled sale stays recorded.
    recorded: (): RecordedSale[] => sales.map((sale) => ({ ...sale })),
    cancelled: (): RecordedSale[] =>
      sales
        .filter((sale) => cancelledIds.has(sale.id))
        .map((sale) => ({ ...sale })),
  };
}

export type SalesRecorded = ReturnType<typeof salesRecorded>;

export function salePending(
  path: string = payAnOrderInCashPath(VILLAGE_FAIR_ID),
) {
  return http.post(path, () => delay("infinite"));
}

export function saleFailsOnce(
  answer: "serverError" | "networkError",
  path: string = payAnOrderInCashPath(VILLAGE_FAIR_ID),
) {
  return http.post(
    path,
    () =>
      answer === "serverError"
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.error(),
    { once: true },
  );
}

export function saleRefusedOnce(
  code: SaleRefusalCode,
  path: string = payAnOrderInCashPath(VILLAGE_FAIR_ID),
) {
  return http.post(path, () => orderRefusal(code, path), { once: true });
}

// A kept token the back no longer accepts, refused when the order is paid.
export function saleSessionRefusedOnce(
  path: string = payAnOrderInCashPath(VILLAGE_FAIR_ID),
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(path, () => volunteerSessionRequired(eventId, path), {
    once: true,
  });
}

// Every cancellation of a sale of the event, as the back routes it.
const anyCancellationPath = (eventId: string) =>
  cancelASalePath(eventId, ":saleId");

export function cancellationPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.delete(anyCancellationPath(eventId), () => delay("infinite"));
}

export function cancellationFailsOnce(
  answer: "serverError" | "networkError",
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.delete(
    anyCancellationPath(eventId),
    () =>
      answer === "serverError"
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.error(),
    { once: true },
  );
}

export function cancellationRefusedOnce(
  code: CancellationRefusalCode,
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.delete(
    anyCancellationPath(eventId),
    ({ request }) =>
      cancellationRefusal(code, new URL(request.url).pathname),
    { once: true },
  );
}

// A kept token the back no longer accepts, refused when the sale is cancelled.
export function cancellationSessionRefusedOnce(
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.delete(
    anyCancellationPath(eventId),
    ({ request }) =>
      volunteerSessionRequired(eventId, new URL(request.url).pathname),
    { once: true },
  );
}

// Answers the next cancellation with a cancelled sale of this total and payment method, whatever the sale recorded:
// what the screen reads then can only come from this answer.
export function cancellationAnsweredOnce(
  cancelled: Pick<SaleView, "totalCents" | "paymentMethod">,
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.delete(
    anyCancellationPath(eventId),
    ({ params }) => {
      const body: SaleView = {
        id: String(params.saleId),
        ...cancelled,
        _links: {},
      };
      return HttpResponse.json(body);
    },
    { once: true },
  );
}

// The returned cups, as the front keeps them on the phone for each event: written as given, readable or not.
export function keepReturnedCupsOnThePhone(eventId: string, kept: unknown) {
  localStorage.setItem(
    `volunteerReturnedCups:${eventId}`,
    typeof kept === "string" ? kept : JSON.stringify(kept),
  );
}

// Whatever the phone keeps of the returned cups of an event, as written: their number and, once a refund was tried,
// the id of its cup return.
export function keptReturnedCupsOnThePhone(eventId: string): unknown {
  const kept = localStorage.getItem(`volunteerReturnedCups:${eventId}`);
  return kept === null ? null : JSON.parse(kept);
}

export type CupReturnRefusalCode =
  | "NO_CUPS_TO_RETURN"
  | "STAND_LENDS_NO_CUPS"
  | "CUP_RETURN_ALREADY_RECORDED"
  | "EVENT_NOT_FOUND"
  | "EVENT_NOT_OPEN"
  | "STAND_CLOSED";

// As DomainExceptionHandler answers each refusal to return cups (CashRegisterIntegrationTest of the back).
function cupReturnRefusal(
  code: CupReturnRefusalCode,
  path: string,
  eventId: string,
) {
  const problems: Record<
    CupReturnRefusalCode,
    [status: number, title: string, detail: string]
  > = {
    NO_CUPS_TO_RETURN: [
      400,
      "No cups to return",
      "A cup return counts at least 1 cup.",
    ],
    STAND_LENDS_NO_CUPS: [
      400,
      "Stand lends no cups",
      "The stand lends no cups.",
    ],
    CUP_RETURN_ALREADY_RECORDED: [
      409,
      "Cup return already recorded",
      "Other returned cups were already refunded under this cup return id.",
    ],
    EVENT_NOT_FOUND: [
      404,
      "Event not found",
      `No event has the id ${eventId}.`,
    ],
    EVENT_NOT_OPEN: [
      409,
      "Event not open",
      "The stand of the event is not open.",
    ],
    STAND_CLOSED: STAND_CLOSED_PROBLEM,
  };
  const [status, title, detail] = problems[code];
  return problem(status, title, detail, path, { errors: [code] });
}

// A cup return as the back records it: the answer.
export type RecordedCupReturn = CupReturnView;

// Records the cup returns as the back does, in the order of its refusals: returned cups sent to where the returnCups
// link of `view` leads become a cup return under the id drawn by the phone, refunded at the cup deposit of the stand;
// the same cups refunded again under the same id are answered the same cup return, without a second one; another
// number of cups under a recorded id is refused.
export function cupReturnsRecorded(
  view: CashRegisterView = villageFairCashRegister,
  eventId: string = VILLAGE_FAIR_ID,
) {
  const link: Link = view._links.returnCups ?? {
    href: returnCupsPath(eventId),
    method: "POST",
  };
  const cupReturns: RecordedCupReturn[] = [];

  async function record(request: Request): Promise<Response> {
    if (request.headers.get("Authorization") !== `Bearer ${VOLUNTEER_TOKEN}`) {
      return volunteerSessionRequired(eventId, link.href);
    }
    const { cupReturnId, cups } = (await request.json()) as ReturnCupsBody;
    if (cups < 1)
      return cupReturnRefusal("NO_CUPS_TO_RETURN", link.href, eventId);
    if (!view.lendsCups)
      return cupReturnRefusal("STAND_LENDS_NO_CUPS", link.href, eventId);
    let cupReturn = cupReturns.find((recorded) => recorded.id === cupReturnId);
    if (cupReturn === undefined) {
      cupReturn = {
        id: cupReturnId,
        cups,
        refundCents: cups * view.cupDepositCents,
      };
      cupReturns.push(cupReturn);
    } else if (cupReturn.cups !== cups) {
      return cupReturnRefusal(
        "CUP_RETURN_ALREADY_RECORDED",
        link.href,
        eventId,
      );
    }
    const body: CupReturnView = { ...cupReturn };
    return HttpResponse.json(body, { status: 201 });
  }

  return {
    handlers: [
      routeOf[link.method](link.href, ({ request }) => record(request)),
    ],
    // The next cup return is recorded, but its answer never reaches the phone.
    answerLostOnce: () =>
      routeOf[link.method](
        link.href,
        async ({ request }) => {
          await record(request);
          return HttpResponse.error();
        },
        { once: true },
      ),
    recorded: (): RecordedCupReturn[] =>
      cupReturns.map((cupReturn) => ({ ...cupReturn })),
  };
}

export type CupReturnsRecorded = ReturnType<typeof cupReturnsRecorded>;

export function cupReturnPending(eventId: string = VILLAGE_FAIR_ID) {
  return http.post(returnCupsPath(eventId), () => delay("infinite"));
}

export function cupReturnFailsOnce(
  answer: "serverError" | "networkError",
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(
    returnCupsPath(eventId),
    () =>
      answer === "serverError"
        ? new HttpResponse(null, { status: 503 })
        : HttpResponse.error(),
    { once: true },
  );
}

export function cupReturnRefusedOnce(
  code: CupReturnRefusalCode,
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(
    returnCupsPath(eventId),
    () => cupReturnRefusal(code, returnCupsPath(eventId), eventId),
    { once: true },
  );
}

// A kept token the back no longer accepts, refused when the returned cups are refunded.
export function cupReturnSessionRefusedOnce(eventId: string = VILLAGE_FAIR_ID) {
  return http.post(
    returnCupsPath(eventId),
    () => volunteerSessionRequired(eventId, returnCupsPath(eventId)),
    { once: true },
  );
}

// Answers the next cup return with this number of cups and this refund, whatever the returned cups sent:
// what the screen reads then can only come from this answer.
export function cupReturnAnsweredOnce(
  answered: Pick<CupReturnView, "cups" | "refundCents">,
  eventId: string = VILLAGE_FAIR_ID,
) {
  return http.post(
    returnCupsPath(eventId),
    async ({ request }) => {
      const { cupReturnId } = (await request.json()) as ReturnCupsBody;
      const body: CupReturnView = { id: cupReturnId, ...answered };
      return HttpResponse.json(body, { status: 201 });
    },
    { once: true },
  );
}

// The organizer closed the stand: entering, showing the cash register, taking an order, paying it and cancelling a sale
// are each refused, whatever the volunteer sends. Registered over the handlers of an open stand, it closes it since.
export function standClosed(eventId: string = VILLAGE_FAIR_ID) {
  const closed = ({ request }: { request: Request }) => {
    const [status, title, detail] = STAND_CLOSED_PROBLEM;
    return problem(status, title, detail, new URL(request.url).pathname, {
      errors: ["STAND_CLOSED"],
    });
  };
  return [
    http.post(enterTheCashRegisterPath(eventId), closed),
    http.get(showTheCashRegisterPath(eventId), closed),
    http.post(takeAnOrderPath(eventId), closed),
    http.post(payAnOrderInCashPath(eventId), closed),
    http.post(payAnOrderByCardPath(eventId), closed),
    http.delete(anyCancellationPath(eventId), closed),
  ];
}
