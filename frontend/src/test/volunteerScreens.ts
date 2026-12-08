import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

export function findEntryTitle() {
  return screen.findByRole("heading", { level: 1, name: "Caisse bénévoles" });
}

export function accessCodeField() {
  return screen.getByRole("textbox", { name: "Code d'accès" });
}

export function enterButton() {
  return screen.getByRole("button", { name: "Entrer" });
}

export async function enterWith(user: UserEvent, accessCode: string) {
  await findEntryTitle();
  await user.type(accessCodeField(), accessCode);
  await user.click(enterButton());
}

export function findCashRegisterTitle(eventName: string) {
  return screen.findByRole("heading", { level: 1, name: eventName });
}

// One list item per menu item, in the order shown.
export function menuLines() {
  return within(screen.getByRole("list", { name: "Carte" })).getAllByRole(
    "listitem",
  );
}

// The list item of the menu that shows this item.
export function menuLine(name: string) {
  const line = menuLines().find(
    (item) => within(item).queryByText(name) !== null,
  );
  if (line === undefined) throw new Error(`No line of the menu shows ${name}`);
  return line;
}

// The texts a volunteer reads in an element, in order, spaces as typed (euros put non-breaking ones).
export function textsOf(element: HTMLElement): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const texts: string[] = [];
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    if (text !== "") texts.push(text);
  }
  return texts;
}

export function addButton(name: string) {
  return screen.getByRole("button", { name: `Ajouter ${name}` });
}

export function removeButton(name: string) {
  return screen.getByRole("button", { name: `Retirer ${name}` });
}

export function queryRemoveButton(name: string) {
  return screen.queryByRole("button", { name: `Retirer ${name}` });
}

export function cupsLine() {
  return screen.getByRole("group", { name: "Gobelets" });
}

export function orderBar() {
  return screen.getByRole("region", { name: "Commande" });
}

// The status of the order bar that reads « Total : … ».
export function total() {
  const found = within(orderBar())
    .getAllByRole("status")
    .find((status) => status.textContent?.includes("Total"));
  if (found === undefined) throw new Error("The order bar shows no total");
  return found;
}

// Waits until the total is no longer being computed and reads `text`.
export async function waitForTotal(text: string) {
  await waitFor(() => {
    expect(total()).not.toHaveAttribute("aria-busy", "true");
    expect(total()).toHaveTextContent(text);
  });
}

export function cashButton() {
  return within(orderBar()).getByRole("button", { name: "Espèces" });
}

export function queryCashButton() {
  return within(orderBar()).queryByRole("button", { name: "Espèces" });
}

// By its role only: « Carte » also names the heading and the list of the menu.
export function cardButton() {
  return within(orderBar()).getByRole("button", { name: "Carte" });
}

export function queryCardButton() {
  return within(orderBar()).queryByRole("button", { name: "Carte" });
}

// Euros put a non-breaking space before « € »: names are compared with plain spaces, as typed in the tests.
const named = (expected: string) => (name: string) =>
  name.replace(/\s+/g, " ").trim() === expected;

// The step of a card payment: a group named by the amount to type on the payment terminal.
export function cardStep(amount: string) {
  return within(orderBar()).getByRole("group", {
    name: named(`Saisissez ${amount} sur le terminal de paiement`),
  });
}

export function queryCardStep() {
  return within(orderBar()).queryByRole("group", {
    name: /^Saisissez .* sur le terminal de paiement$/,
  });
}

export function paymentAcceptedButton() {
  return within(orderBar()).getByRole("button", { name: "Paiement accepté" });
}

// « Réessayer » of the order bar: of the sale or of the total, which never show together.
export function retryButton() {
  return within(orderBar()).getByRole("button", { name: "Réessayer" });
}

export function findRetryButton() {
  return within(orderBar()).findByRole("button", { name: "Réessayer" });
}

export function recordingButton() {
  return within(orderBar()).findByRole("button", { name: "Enregistrement…" });
}

export function clearOrderButton() {
  return within(orderBar()).getByRole("button", { name: "Vider la commande" });
}

// The status of the order bar that reads « Vente enregistrée », if any.
export function querySaleRecorded() {
  return (
    within(orderBar())
      .queryAllByRole("status")
      .find((status) => named("Vente enregistrée")(status.textContent ?? "")) ??
    null
  );
}

export async function findSaleRecorded() {
  return waitFor(() => {
    const status = querySaleRecorded();
    if (status === null)
      throw new Error("The order bar does not read « Vente enregistrée »");
    return status;
  });
}

export function findOrderAlert() {
  return within(orderBar()).findByRole("alert");
}

// The names of the buttons of the order bar, in the order shown.
export function orderBarButtons() {
  return within(orderBar())
    .getAllByRole("button")
    .map((button) => (button.textContent ?? "").trim());
}
