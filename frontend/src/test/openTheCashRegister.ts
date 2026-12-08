import type { RequestHandler } from "msw";
import { renderAppAt } from "./renderApp";
import { server } from "./server";
import {
  cashAndCard,
  cashRegisterShown,
  keepOrderOnThePhone,
  orderTaken,
  salesRecorded,
  storeVolunteerToken,
  VILLAGE_FAIR_ID,
  villageFairCashRegister,
  volunteerCashRegisterPage,
  type CashRegisterView,
  type KeptOrder,
  type PaymentLinks,
} from "./volunteerApi";
import { findCashRegisterTitle } from "./volunteerScreens";

// A volunteer already in the cash register of the village fair, on a phone that may keep an order in progress.
// `payments` are the links the priced order carries; `sales` records what gets paid, as the back does.
export async function openTheCashRegister({
  view = villageFairCashRegister,
  kept,
  answeringFirst = [],
  payments = cashAndCard(VILLAGE_FAIR_ID),
}: {
  view?: CashRegisterView;
  kept?: KeptOrder;
  answeringFirst?: RequestHandler[];
  payments?: PaymentLinks;
} = {}) {
  storeVolunteerToken(VILLAGE_FAIR_ID);
  if (kept !== undefined) keepOrderOnThePhone(VILLAGE_FAIR_ID, kept);
  const sales = salesRecorded(view, VILLAGE_FAIR_ID, payments);
  // Handlers given to one server.use call answer in their order, so the ones that must answer first come first.
  server.use(
    ...answeringFirst,
    cashRegisterShown(VILLAGE_FAIR_ID, view),
    orderTaken(view, VILLAGE_FAIR_ID, payments),
    ...sales.handlers,
  );
  const rendered = renderAppAt(volunteerCashRegisterPage(VILLAGE_FAIR_ID));
  await findCashRegisterTitle("Village fair");
  return { ...rendered, sales };
}
