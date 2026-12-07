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
