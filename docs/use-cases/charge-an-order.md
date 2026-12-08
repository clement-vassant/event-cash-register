# UC7. Charge an order (`ChargeAnOrderInCash`, `ChargeAnOrderByCard`)

> Draft: this spec is proposed and not validated yet; nothing of it is implemented.

**What it does.** At the counter, once the customer's order is composed, a volunteer charges it in cash (« Espèces ») or by card on the SumUp terminal (« Carte »). The API prices the order again at the frozen menu and cup deposit of the open stand and records it as a `Sale` of the event, with the names, prices and cup deposit paid and its payment method. In cash, the volunteer may tell the cash tendered and reads the change due (« À rendre : 1,50 € »). The cash register then starts a new order for the next customer.

**Who.** A volunteer in the cash register of the event, on their phone.

```gherkin
Feature: Charge an order
  At the counter, once the customer's order is composed, the volunteer charges it
  in cash or by card on the SumUp terminal. Charging records the order as a sale
  of the event, at the frozen menu and cup deposit, and the cash register starts
  a new order for the next customer.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And the cup deposit of « Fête du village » is 1,00 €
    And a volunteer is in its cash register

  Rule: Charging records the order as a sale, at the prices paid

    Example: An order charged in cash becomes a sale
      Given the order holds 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups
      When the volunteer charges the order in cash
      Then a sale of « Fête du village » paid in cash is recorded
      And it holds 2 « Limonade 25 cl » at 2,00 €, 1 « Crêpe » at 2,50 € and 2 cups at 1,00 €, for 8,50 €

    Example: An order charged by card becomes a sale
      Given the order holds 1 « Crêpe »
      When the volunteer charges the order by card
      Then a sale of 2,50 € paid by card is recorded for « Fête du village »

  Rule: An empty order cannot be charged

    Example: An empty order offers no payment
      Given the order holds 1 « Crêpe »
      When the volunteer takes one « Crêpe » off the order
      Then they read neither « Espèces » nor « Carte »

    Example: An empty order is refused
      When an empty order is charged in cash for « Fête du village »
      Then the charge is refused as there is nothing to charge (`NothingToCharge`)
      And no sale is recorded

    Example: Cups without any item are charged
      Given the order holds 1 cup and no item
      When the volunteer charges the order in cash
      Then a sale of 1,00 € paid in cash is recorded for « Fête du village »

  Rule: The change due is the cash tendered minus the total

    Background:
      Given the order holds 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups

    Example: The customer pays with a 10 € bill
      When the volunteer charges the order in cash with 10,00 € tendered
      Then they read « À rendre : 1,50 € »

    Example: The customer gives the exact amount
      When the volunteer charges the order in cash at the exact amount
      Then they read « Vente enregistrée »
      And they read no « À rendre »

    Example: The customer gives too little
      When the volunteer charges the order in cash with 5,00 € tendered
      Then the charge is refused as the cash tendered is below the total (`CashTenderedBelowTotal`)
      And no sale is recorded

  Rule: A card payment is recorded only once the volunteer confirms the terminal accepted it

    Example: The volunteer reads the amount to type on the terminal
      Given the order holds 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups
      When the volunteer chooses to charge the order by card
      Then they read « Saisissez 8,50 € sur le terminal SumUp »

    Example: The terminal accepted the payment
      Given the volunteer chose to charge an order of 8,50 € by card
      When they confirm the payment was accepted
      Then a sale of 8,50 € paid by card is recorded for « Fête du village »

    Example: The terminal refused the payment
      Given the order holds 1 « Crêpe »
      When the volunteer chooses to charge the order by card but cancels
      Then no sale is recorded
      And the order still holds 1 « Crêpe »

  Rule: Once charged, the cash register starts a new order

    Example: Right after a sale
      Given the order holds 2 « Limonade 25 cl » and 2 cups
      When the volunteer charges the order in cash
      Then they read « Vente enregistrée »
      And they read « Commande vide »

    Example: The change due goes away with the next order
      Given the volunteer just read « À rendre : 1,50 € »
      When they add « Crêpe » to a new order
      Then they no longer read « À rendre : 1,50 € »

  Rule: Charging the same order twice records one sale

    Example: The answer was lost after the sale was recorded
      Given the order of 2 « Limonade 25 cl » was charged in cash
      And its sale was recorded but the answer never reached the phone
      When the volunteer charges the order again
      Then only one sale of 4,00 € is recorded for « Fête du village »

    Example: The server cannot be reached while charging
      Given the order holds 2 « Limonade 25 cl »
      And the server cannot be reached
      When the volunteer charges the order in cash
      Then they read « Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez. »
      And the order still holds 2 « Limonade 25 cl »

  Rule: An order the cash register does not take is not charged

    Example: An item that is not on this menu is refused
      Given « Kermesse » has « Barbe à papa » on its menu
      When an order of 1 « Barbe à papa » is charged in cash for « Fête du village »
      Then the charge is refused as the item is not on the menu (`MenuItemNotFound`)
      And no sale is recorded

  Rule: Several phones charge at once

    Example: Léa and Tom charge at the same time
      Given Léa's order holds 2 « Limonade 25 cl »
      And Tom's order holds 1 « Crêpe »
      When both charge their order in cash at the same time
      Then « Fête du village » has a sale of 4,00 € and a sale of 2,50 €
```

A volunteer whose session expired enters the cash register again and gets their order back: see [Take an order](take-an-order.md).
