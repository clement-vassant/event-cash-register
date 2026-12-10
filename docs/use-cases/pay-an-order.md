# UC7. Pay an order (`PayAnOrderInCash`, `PayAnOrderByCard`)

**What it does.** At the counter, once the customer's order is composed, a volunteer has it paid in cash (« Espèces », recorded in one tap) or by card on the payment terminal (« Carte »), whatever its brand: the cash register then reads « Saisissez 8,50 € sur le terminal de paiement », « Paiement accepté » records the sale and « Annuler » keeps the order. The app neither drives nor checks the terminal. The API prices the order again at the frozen menu and cup deposit of the open stand and records it as a `Sale` of the event, with the names, prices and cup deposit paid, its payment method (`PaymentMethod`, `CASH` or `CARD`) and the time it was paid at, read on the clock of the server, which no screen shows yet. A sale has no number. The sale tells cash from card: with the cup returns, always refunded in cash (see [Return cups](return-cups.md)), the sales paid in cash tell the organizer what the cash box should hold at the end of the event. The cash tendered and the change due stay out of the app. The cash register then comes back to an empty order for the next customer, with « Vente enregistrée » until the first change of that order, and « Annuler la vente » next to it (see [Cancel a sale](cancel-a-sale.md)).

Each payment method is its own use case and its own action of the priced order (`PAY_AN_ORDER_IN_CASH`, `PAY_AN_ORDER_BY_CARD`, from `Order.availableActions`), with its own link (`payAnOrderInCash`, `payAnOrderByCard`): the screen shows « Espèces » or « Carte » only when its link is there, so that a stand that has no payment terminal offers cash only. The organizer says whether the stand has one while the event is in preparation ([Set the payment terminal](set-the-payment-terminal.md)), and the open stand keeps that setting (`PaymentTerminal`), frozen when it opened: an order that holds something offers cash, and card too only when the stand takes card payments (`takesCardPayments()`); an empty order offers neither. `PayAnOrderInCash` and `PayAnOrderByCard` read the stand through `StandRepository.getOpen`, which refuses a payment once the stand is closed (`StandClosed`, see [Close the stand](close-the-stand.md)), ask the `OpenStand` to have the order paid (`payAnOrderInCash`, `payAnOrderByCard`), which prices it as `takeAnOrder` does and refuses an empty order (`NothingToPay`), look for the sale already recorded under that id (`SaleRepository.find`), ask it whether this payment is that sale paid again (`Sale.replayedBy`: the recorded sale, or a refusal), then save the `Sale` through `SaleRepository.save`, which only records it. At a stand that has no payment terminal, `payAnOrderByCard` refuses first, before it prices the order, by the same `takesCardPayments()` (`StandTakesNoCardPayments`): the screen never gets there, as it has no « Carte » to show. The stand and the event do not change, so two phones never clash.

The phone draws the `SaleId` of each order before it asks for the payment: paying the same order again under the same id, when the answer was lost, records one sale, which keeps the time it was first paid at; another order, or another payment method, under an id already recorded is refused (`SaleAlreadyRecorded`); once that sale is cancelled, every payment under its id is refused (`SaleCancelled`), even for the very same order. An order changed or cleared after a payment that got no answer is paid as a new sale, under a new id. A sale recorded by mistake is cancelled right after it: see [Cancel a sale](cancel-a-sale.md).

**Who.** A volunteer in the cash register of the event, on their phone.

```gherkin
Feature: Pay an order
  At the counter, once the customer's order is composed, the volunteer has it paid
  in cash or by card on the payment terminal. Paying records the order as a sale
  of the event, at the frozen menu and cup deposit, and the cash register starts
  a new order for the next customer.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And the cup deposit of « Fête du village » is 1,00 €
    And its stand has a payment terminal
    And a volunteer is in its cash register

  Rule: Paying records the order as a sale, at the prices paid

    Example: An order paid in cash becomes a sale
      Given the order holds 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups
      When the volunteer has the order paid in cash
      Then a sale of « Fête du village » paid in cash is recorded
      And it holds 2 « Limonade 25 cl » at 2,00 €, 1 « Crêpe » at 2,50 € and 2 cups at 1,00 €, for 8,50 €

    Example: An order paid by card becomes a sale
      Given the order holds 1 « Crêpe »
      When the volunteer has the order paid by card
      Then a sale of 2,50 € paid by card is recorded for « Fête du village »

    Example: The sale keeps the time it was paid at
      Given the order holds 1 « Crêpe »
      When the volunteer has the order paid in cash on 13/06/2027 at 15:42
      Then the sale is recorded as paid on 13/06/2027 at 15:42

  Rule: An empty order cannot be paid

    Example: An empty order offers no payment
      Given the order holds 1 « Crêpe »
      When the volunteer takes one « Crêpe » off the order
      Then they read neither « Espèces » nor « Carte »

    Example: An empty order is refused
      When an empty order is paid in cash for « Fête du village »
      Then the payment is refused as there is nothing to pay (`NothingToPay`)
      And no sale is recorded

    Example: Cups without any item are paid
      Given the order holds 1 cup and no item
      When the volunteer has the order paid in cash
      Then a sale of 1,00 € paid in cash is recorded for « Fête du village »

  Rule: Card is offered only at a stand that has a payment terminal

    Example: A stand with a payment terminal offers cash and card
      Given the order is empty
      When the volunteer adds « Crêpe » to the order
      Then the order is offered « Espèces » and « Carte »

    Example: A stand with no payment terminal offers cash only
      Given the stand of « Tournoi de pétanque » is open with « Crêpe » at 2,50 € and no payment terminal
      And the order of a volunteer in its cash register is empty
      When the volunteer adds « Crêpe » to the order
      Then the order is offered « Espèces » only

    Example: A card payment sent anyway is refused
      Given the stand of « Tournoi de pétanque » is open with « Crêpe » at 2,50 € and no payment terminal
      When an order of 1 « Crêpe » is paid by card for « Tournoi de pétanque »
      Then the payment is refused as the stand takes no card payments (`StandTakesNoCardPayments`)
      And no sale is recorded

    Example: The payment terminal is checked before the order
      Given the stand of « Tournoi de pétanque » is open with « Crêpe » at 2,50 € and no payment terminal
      When an empty order is paid by card for « Tournoi de pétanque »
      Then the payment is refused as the stand takes no card payments (`StandTakesNoCardPayments`), not as nothing to pay

  Rule: A card payment is recorded only once the volunteer confirms the terminal accepted it

    Example: The volunteer reads the amount to type on the terminal
      Given the order holds 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups
      When the volunteer chooses the card for the order
      Then they read « Saisissez 8,50 € sur le terminal de paiement »

    Example: The terminal accepted the payment
      Given the volunteer chose the card for an order of 8,50 €
      When they confirm the payment was accepted
      Then a sale of 8,50 € paid by card is recorded for « Fête du village »

    Example: The terminal refused the payment
      Given the order holds 1 « Crêpe »
      When the volunteer chooses the card for the order but cancels
      Then no sale is recorded
      And the order still holds 1 « Crêpe »

  Rule: Once paid, the cash register starts a new order

    Example: Right after a sale
      Given the order holds 2 « Limonade 25 cl » and 2 cups
      When the volunteer has the order paid in cash
      Then they read « Vente enregistrée »
      And they read « Commande vide »

    Example: The confirmation goes away with the next order
      Given the volunteer just read « Vente enregistrée »
      When they add « Crêpe » to a new order
      Then they no longer read « Vente enregistrée »

  Rule: Paying the same order twice records one sale

    Example: The answer was lost after the sale was recorded
      Given the order of 2 « Limonade 25 cl » was paid in cash
      And its sale was recorded but the answer never reached the phone
      When the volunteer has the order paid again
      Then only one sale of 4,00 € is recorded for « Fête du village »
      And it keeps the time it was first paid at

    Example: A sale already recorded is not replaced by another order
      Given the order of 2 « Limonade 25 cl » was paid in cash and recorded
      When an order of 1 « Crêpe » is paid in cash as that same sale
      Then the payment is refused as the sale is already recorded (`SaleAlreadyRecorded`)
      And the sale still holds 2 « Limonade 25 cl »

    Example: The phone is reloaded before the answer
      Given the order of 2 « Limonade 25 cl » was paid in cash
      And its sale was recorded but the phone was reloaded before the answer
      When the volunteer has the order paid in cash again
      Then only one sale of 4,00 € is recorded for « Fête du village »

    Example: The other payment method is chosen for an order already paid
      Given the order of 2 « Limonade 25 cl » was paid in cash
      And its sale was recorded but the phone was reloaded before the answer
      When the volunteer has the order paid by card
      Then they read « Cette commande était déjà encaissée : la vente est enregistrée. »
      And they read « Commande vide »
      And only one sale of 4,00 € paid in cash is recorded for « Fête du village »

    Example: The server cannot be reached while paying
      Given the order holds 2 « Limonade 25 cl »
      And the server cannot be reached
      When the volunteer has the order paid in cash
      Then they read « Impossible de joindre le serveur. La vente n'est peut-être pas enregistrée : réessayez. »
      And the order still holds 2 « Limonade 25 cl »

  Rule: An order the cash register does not take is not paid

    Example: An item that is not on this menu is refused
      Given « Kermesse » has « Barbe à papa » on its menu
      When an order of 1 « Barbe à papa » is paid in cash for « Fête du village »
      Then the payment is refused as the item is not on the menu (`MenuItemNotFound`)
      And no sale is recorded

  Rule: Several phones take payments at once

    Example: Léa and Tom take a payment at the same time
      Given Léa's order holds 2 « Limonade 25 cl »
      And Tom's order holds 1 « Crêpe »
      When both have their order paid in cash at the same time
      Then « Fête du village » has a sale of 4,00 € and a sale of 2,50 €
```

A volunteer whose session expired enters the cash register again and gets their order back: see [Take an order](take-an-order.md).
