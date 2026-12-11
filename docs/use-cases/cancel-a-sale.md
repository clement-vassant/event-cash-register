# UC8. Cancel a sale (`CancelASale`)

**What it does.** Right after a sale, a volunteer who recorded it by mistake, or whose customer changed their mind, cancels it: next to « Vente enregistrée », the cash register offers « Annuler la vente », asks in a dialog « Annuler la vente de 4,00 € en espèces ? » (« Annuler la vente de 2,50 € par carte ? » for a sale paid by card) and cancels the sale on « Annuler la vente »; « Garder la vente », or closing the dialog, changes nothing. The sale is not deleted: it stays recorded, as cancelled, with everything it held (names, prices, cup deposit, payment method, time it was paid at) and the time it was cancelled at, read on the clock of the server, which the list of the sales of the organizer shows ([List the sales](list-the-sales.md)); it counts in no total of the report of the event, which tells the cancelled sales apart ([Close the stand](close-the-stand.md)). The app drives neither the cash box nor the payment terminal: the volunteer then reads what to give back, « Vente annulée. Si le client a payé, rendez-lui 4,00 €. » for a sale paid in cash, « Vente annulée. Si le client a payé, remboursez 4,00 € sur le terminal de paiement. » for a sale paid by card, until the first change of the order. The order of the cancelled sale comes back as the order in progress: correcting a sale is cancelling it, changing its order and having it paid again, which records a new sale; a customer who leaves has their order cleared (see [Take an order](take-an-order.md)).

Cancelling is one use case and one action for both payment methods (`CANCEL_A_SALE`, from `Sale.availableActions`), with its link (`cancelASale`) on the sale just recorded: the screen shows « Annuler la vente » only when that link is there. A paid sale (`PaidSale`) offers it, a cancelled sale (`CancelledSale`) offers nothing; the sale just recorded keeps only this action of the sale, as cancelling a sale afterwards belongs to the organizer ([Cancel a sale afterwards](cancel-a-sale-afterwards.md)). The route is described in [api.md](../api.md#caisse-bénévoles). `CancelASale` reads the stand of the event through `StandRepository.getOpen`, as only an open stand cancels a sale, as only an open stand records one (`StandClosed` once the stand is closed), then the sale of the event through `SaleRepository.get`, which finds no sale that does not exist or belongs to another event (`SaleNotFound`), asks the `OpenStand` to cancel it at the time of the server (`cancelASale`), then saves it through `SaleRepository.save`. Cancelling a sale already cancelled, by the organizer meanwhile or by this phone when the answer of a first cancellation was lost, is refused (`SaleAlreadyCancelled`), and the sale keeps the time it was first cancelled at. The stand and the event do not change. When the cancellation is refused, as the sale is not found or already cancelled, the dialog closes and the cash register reads « Vente introuvable : elle n'est pas annulée. » or « Cette vente est déjà annulée. » instead of « Vente enregistrée », without « Annuler la vente »; the order does not come back and the volunteer reads nothing to give back.

At the cash register, only the phone that just recorded a sale can cancel it, and only while it reads « Vente enregistrée »: a sale has no number and the cash register lists no sale, so the first change of the next order or a reload of the page takes « Annuler la vente » away. An order paid again the same way after a reload that came before the answer reads « Vente enregistrée » like any sale just recorded, and so offers « Annuler la vente »; an order found already paid (« Cette commande était déjà encaissée : la vente est enregistrée. ») does not. The server sets no time limit, but once the stand is closed the cash register cancels no sale any more: the cancellation is refused (`StandClosed`) and the volunteer reads « La caisse est fermée. » ([Close the stand](close-the-stand.md)). An older sale, or one recorded on another phone, is cancelled by the organizer, from the list of the sales ([Cancel a sale afterwards](cancel-a-sale-afterwards.md)). The id of a cancelled sale is never used again: the order that comes back is paid under a new `SaleId`, and a payment under the id of a cancelled sale is refused (`SaleCancelled`), even for the very same order.

**Who.** A volunteer in the cash register of the event, on the phone that just recorded the sale.

```gherkin
Feature: Cancel a sale
  Right after a sale, the volunteer who recorded it by mistake, or whose customer
  changed their mind, cancels it. The sale stays recorded, as cancelled, the
  volunteer reads what to give back, and the order comes back to be corrected
  and paid again.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And the cup deposit of « Fête du village » is 1,00 €
    And a volunteer is in its cash register

  Rule: A cancelled sale stays recorded, as cancelled

    Example: A sale paid in cash is cancelled
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      When they cancel the sale and confirm
      Then the sale of 4,00 € paid in cash is recorded as cancelled
      And it still holds 2 « Limonade 25 cl » at 2,00 €

    Example: The cancelled sale keeps the time it was cancelled at
      Given the volunteer had an order of 1 « Crêpe » paid in cash on 13/06/2027 at 15:42
      When they cancel the sale and confirm on 13/06/2027 at 15:44
      Then the sale is recorded as cancelled on 13/06/2027 at 15:44
      And it is still recorded as paid on 13/06/2027 at 15:42

  Rule: A sale is cancelled only once the volunteer confirms

    Example: The volunteer is asked before the sale is cancelled
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      When they start cancelling the sale
      Then they read « Annuler la vente de 4,00 € en espèces ? »
      And the sale of 4,00 € is not cancelled

    Example: Keeping the sale
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      When they start cancelling the sale but keep it
      Then the sale of 4,00 € is not cancelled
      And they still read « Vente enregistrée »

  Rule: Once the sale is cancelled, the volunteer reads what to give back

    Scenario Outline: What to give back depends on how the sale was paid
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid <method>
      When they cancel the sale and confirm
      Then they read « <message> »

      Examples:
        | method  | message                                                                            |
        | in cash | Vente annulée. Si le client a payé, rendez-lui 4,00 €.                             |
        | by card | Vente annulée. Si le client a payé, remboursez 4,00 € sur le terminal de paiement. |

    Example: The reminder goes away with the next change of the order
      Given the volunteer just read « Vente annulée. Si le client a payé, rendez-lui 4,00 €. »
      When they add « Crêpe » to the order
      Then they no longer read « Vente annulée. Si le client a payé, rendez-lui 4,00 €. »

  Rule: The order of the cancelled sale comes back, to be corrected and paid again

    Example: The order comes back with its items and its cups
      Given the volunteer just had an order of 2 « Limonade 25 cl » and 2 cups paid in cash
      When they cancel the sale and confirm
      Then the order holds 2 « Limonade 25 cl » and 2 cups
      And they read « Total : 6,00 € »

    Example: The wrong payment method is corrected
      Given the volunteer cancelled the sale of 2 « Limonade 25 cl » paid in cash by mistake
      When they have the order that came back paid by card
      Then a sale of 4,00 € paid by card is recorded for « Fête du village »
      And the sale of 4,00 € paid in cash is still recorded as cancelled

  Rule: Only the sale just recorded on this phone is offered to cancel

    Example: Right after a sale
      Given the order holds 2 « Limonade 25 cl »
      When the volunteer has the order paid in cash
      Then they read « Annuler la vente » next to « Vente enregistrée »

    Example: The next order has started
      Given the volunteer just read « Vente enregistrée »
      When they add « Crêpe » to a new order
      Then they no longer read « Annuler la vente »

    Example: The page was reloaded
      Given the volunteer just read « Vente enregistrée »
      When they come back to the cash register
      Then they no longer read « Annuler la vente »

    Example: A cancelled sale is not offered again
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      When they cancel the sale and confirm
      Then they no longer read « Annuler la vente »

    Example: An order found already paid is not offered to cancel
      Given the order of 2 « Limonade 25 cl » was paid in cash
      And its sale was recorded but the phone was reloaded before the answer
      When the volunteer has the order paid by card
      Then they read « Cette commande était déjà encaissée : la vente est enregistrée. »
      And they do not read « Annuler la vente »

    Example: An order paid again the same way after a reload is offered to cancel
      Given the order of 2 « Limonade 25 cl » was paid in cash
      And its sale was recorded but the phone was reloaded before the answer
      When the volunteer has the order paid in cash again
      Then they read « Annuler la vente » next to « Vente enregistrée »

  Rule: When the server cannot be reached, the volunteer is still asked to cancel the sale

    Example: The server cannot be reached while cancelling
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      And the server cannot be reached
      When they cancel the sale and confirm
      Then they read « Impossible de joindre le serveur. La vente n'est peut-être pas annulée : réessayez. »
      And they are still asked « Annuler la vente de 4,00 € en espèces ? »

  Rule: A sale already cancelled is not cancelled again

    Example: The answer was lost after the sale was cancelled
      Given the sale of 2 « Limonade 25 cl » paid in cash was cancelled at 15:44
      And the answer never reached the phone
      When the volunteer cancels the sale again and confirms
      Then the cancellation is refused as the sale is already cancelled (`SaleAlreadyCancelled`)
      And they read « Cette vente est déjà annulée. »
      And the sale is still recorded as cancelled at 15:44

    Example: The organizer cancelled the sale meanwhile
      Given the volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      And the organizer cancelled that sale since
      When the volunteer cancels the sale and confirms
      Then they read « Cette vente est déjà annulée. »
      And they no longer read « Annuler la vente »

  Rule: A sale the cash register does not hold is not cancelled

    Example: A sale that was never recorded
      When a sale that was never recorded is cancelled for « Fête du village »
      Then the cancellation is refused as the sale is not found (`SaleNotFound`)

    Example: A sale of another event
      Given « Kermesse » has a sale of 2,50 € paid in cash
      When that sale is cancelled from the cash register of « Fête du village »
      Then the cancellation is refused as the sale is not found (`SaleNotFound`)
      And the sale of « Kermesse » is not cancelled

  Rule: A cancelled sale is never paid again: paying its order records a new sale

    Example: The same order is paid again the same way
      Given the volunteer cancelled the sale of 2 « Limonade 25 cl » paid in cash
      When they have the order that came back paid in cash
      Then « Fête du village » has a cancelled sale of 4,00 € and a sale of 4,00 € paid in cash

    Example: A payment under the id of a cancelled sale is refused
      Given the sale of 2 « Limonade 25 cl » paid in cash was cancelled
      When an order of 2 « Limonade 25 cl » is paid in cash as that same sale
      Then the payment is refused as the sale is cancelled (`SaleCancelled`)
      And the sale is still recorded as cancelled
```

When the session of the volunteer expired, they enter the cash register again: see [Take an order](take-an-order.md).
