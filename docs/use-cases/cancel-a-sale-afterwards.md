# UC12. Cancel a sale afterwards (`CancelASaleAfterwards`)

**What it does.** From the list of the sales ([List the sales](list-the-sales.md)), the organizer cancels a sale recorded by mistake, whatever its age and whichever phone recorded it, while the stand is open and once it is closed: closing the stand stops the volunteers, not the organizer, who counts the cash box once the stand is closed and finds the mistakes then. In a paid sale opened in the list, under its items, « Annuler la vente » asks in a dialog « Annuler la vente de 4,00 € en espèces de 15:42 ? » and cancels the sale on « Annuler la vente »; « Garder la vente », or closing the dialog, changes nothing. As for the volunteer ([Cancel a sale](cancel-a-sale.md)), the sale is not deleted: it stays recorded, as cancelled, with everything it held and the time it was cancelled at, read on the clock of the server, and it counts in no total of the report, which then moves, even once the stand is closed. The organizer reads « Vente annulée : elle ne compte plus dans le bilan. » in the sale, which stays open in its place, with « Voir le bilan » to go back up to the report; the page reads the event, the report and the sales again, and the sale reads « Annulée à 22:30 ». The app reminds nothing to give back: the customer is usually gone; giving money back, if needed, is up to the organizer. There is no reason to give, and a cancelled sale is not restored.

Cancelling afterwards is a use case of its own, apart from the volunteer's `CancelASale`: another actor, another guard (an event of the association whose stand opened, rather than an open stand) and another answer (no reminder of what to give back). It is an action of the sale (`CANCEL_A_SALE_AFTERWARDS`, from `Sale.availableActions`: a `PaidSale` offers it, a `CancelledSale` offers nothing), with its link (`cancelASaleAfterwards`) on each paid sale of the list: the list keeps only this action of the sale, and the sale just recorded at the cash register only `CANCEL_A_SALE`. `CancelASaleAfterwards` reads the event of the association through `EventRepository.getServed` (an event whose stand opened, a `ServedEvent`, `EventNotOpen` otherwise), then the sale of the event through `SaleRepository.get` (`SaleNotFound` for a sale that does not exist or belongs to another event), asks the event to cancel it at the time of the server (`cancelASaleAfterwards`), then saves it through `SaleRepository.save`. Neither the event nor the stand changes: a closed stand stays closed and still refuses every operation of the volunteers. The organizer cancelling a sale already cancelled, by a volunteer or by themselves from a list no longer up to date, is refused (`SaleAlreadyCancelled`): they read « Cette vente est déjà annulée. » in the sale and the page reads the sales again. A volunteer cancelling a sale already cancelled is refused the same way and reads the same message ([Cancel a sale](cancel-a-sale.md)). A sale not found reads « Vente introuvable : elle n'est pas annulée. » in the sale. In practice the organizer and a volunteer never cancel the same sale at the same time, so the sale still needs no version.

**Who.** The organizer alone, with a valid organizer session (see [Common behaviours](common-behaviours.md)), for an event of their association (see [List my events](list-my-events.md)).

```gherkin
Feature: Cancel a sale afterwards
  From the list of the sales, the organizer cancels a sale recorded by mistake,
  whatever its age and whichever phone recorded it. The sale stays recorded, as
  cancelled, and no longer counts in the report.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And « Fête du village » has a sale of 4,00 € paid in cash on 13/06/2027 at 15:42

  Rule: Only a paid sale is offered to cancel

    Example: A paid sale is offered to cancel
      When the organizer lists the sales of « Fête du village »
      Then the sale of 15:42 is offered to cancel

    Example: A cancelled sale is not offered to cancel
      Given the sale of 15:42 was cancelled
      When the organizer lists the sales of « Fête du village »
      Then the sale of 15:42 is not offered to cancel

  Rule: The sale is cancelled only once the organizer confirms

    Example: The organizer is asked before the sale is cancelled
      When the organizer starts cancelling the sale of 15:42
      Then they read « Annuler la vente de 4,00 € en espèces de 15:42 ? »
      And the sale of 15:42 is not cancelled

    Example: Keeping the sale
      When the organizer starts cancelling the sale of 15:42 but keeps it
      Then the sale of 15:42 is not cancelled

  Rule: A cancelled sale stays recorded, as cancelled, at the time of the server

    Example: The organizer cancels a sale
      When the organizer cancels the sale of 15:42 and confirms on 13/06/2027 at 22:30
      Then they read « Vente annulée : elle ne compte plus dans le bilan. »
      And the sale of 15:42 is recorded as cancelled on 13/06/2027 at 22:30

  Rule: The organizer cancels a sale while the stand is open and once it is closed

    Example: The stand is closed
      Given the organizer closed the stand of « Fête du village »
      When the organizer cancels the sale of 15:42 and confirms
      Then the sale of 15:42 is recorded as cancelled
      And the stand of « Fête du village » is still closed

    Example: An event in preparation has no sale to cancel
      Given « Kermesse » is in preparation
      When the organizer cancels a sale of « Kermesse »
      Then the cancellation is refused as the stand is not open (`EventNotOpen`)

  Rule: A sale already cancelled is not cancelled again

    Example: The volunteer cancelled the sale meanwhile
      Given the organizer listed the sales of « Fête du village »
      And a volunteer cancelled the sale of 15:42 at 15:44 since
      When the organizer cancels the sale of 15:42 and confirms
      Then the cancellation is refused as the sale is already cancelled (`SaleAlreadyCancelled`)
      And they read « Cette vente est déjà annulée. »
      And the sale of 15:42 is still recorded as cancelled at 15:44

  Rule: Only the sales of the event, in the association of the organizer, are cancelled

    Example: A sale of another event
      Given « Kermesse » has a sale of 2,50 € paid in cash
      When the organizer cancels that sale from the sales of « Fête du village »
      Then the cancellation is refused as the sale is not found (`SaleNotFound`)
      And the sale of « Kermesse » is not cancelled

    Example: The event of another association
      Given « Tournoi » belongs to another association and has a sale of 2,50 € paid in cash
      When the organizer cancels that sale of « Tournoi »
      Then the cancellation is refused as the event is not found (`EventNotFound`)
      And the sale of « Tournoi » is not cancelled
```
