import type { RequestHandler } from "msw";
import { renderAppAt } from "./renderApp";
import { server } from "./server";
import {
  cancelASaleLinkOfTheBack,
  cashAndCard,
  cashRegisterShown,
  cupReturnsRecorded,
  keepOrderOnThePhone,
  keepReturnedCupsOnThePhone,
  orderTaken,
  salesRecorded,
  storeVolunteerToken,
  VILLAGE_FAIR_ID,
  villageFairCashRegister,
  volunteerCashRegisterPage,
  type CashRegisterView,
  type KeptOrder,
  type Link,
  type PaymentLinks,
} from "./volunteerApi";
import { findCashRegisterTitle } from "./volunteerScreens";

// A volunteer already in the cash register of the village fair, on a phone that may keep an order in progress
// and returned cups not refunded yet (`returnedCups`, the entry as the phone keeps it).
// `payments` are the links the priced order carries; `sales` records what gets paid, as the back does;
// `cancelASaleLink` is the link each recorded sale carries to cancel it; `cupReturns` records the returned cups
// refunded, as the back does, where the returnCups link of `view` leads.
export async function openTheCashRegister({
  view = villageFairCashRegister,
  kept,
  returnedCups,
  answeringFirst = [],
  payments = cashAndCard(VILLAGE_FAIR_ID),
  cancelASaleLink = cancelASaleLinkOfTheBack(VILLAGE_FAIR_ID),
}: {
  view?: CashRegisterView;
  kept?: KeptOrder;
  returnedCups?: unknown;
  answeringFirst?: RequestHandler[];
  payments?: PaymentLinks;
  cancelASaleLink?: (saleId: string) => Link;
} = {}) {
  storeVolunteerToken(VILLAGE_FAIR_ID);
  if (kept !== undefined) keepOrderOnThePhone(VILLAGE_FAIR_ID, kept);
  if (returnedCups !== undefined)
    keepReturnedCupsOnThePhone(VILLAGE_FAIR_ID, returnedCups);
  const sales = salesRecorded(
    view,
    VILLAGE_FAIR_ID,
    payments,
    cancelASaleLink,
  );
  const cupReturns = cupReturnsRecorded(view, VILLAGE_FAIR_ID);
  // Handlers given to one server.use call answer in their order, so the ones that must answer first come first.
  server.use(
    ...answeringFirst,
    cashRegisterShown(VILLAGE_FAIR_ID, view),
    orderTaken(view, VILLAGE_FAIR_ID, payments),
    ...sales.handlers,
    ...cupReturns.handlers,
  );
  const rendered = renderAppAt(volunteerCashRegisterPage(VILLAGE_FAIR_ID));
  await findCashRegisterTitle("Village fair");
  return { ...rendered, sales, cupReturns };
}
