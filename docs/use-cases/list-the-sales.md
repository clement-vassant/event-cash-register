# UC11. List the sales (`ListTheSales`)

**What it does.** During the service and once the stand is closed, the organizer lists every sale of an event, the most recent first, to check what was recorded and find a sale recorded by mistake. Each sale shows the time it was paid at (`paidAt`, read on the clock of the server when it was paid), its payment method, its total, its items with their quantities and its cups; a cancelled sale is listed too, as cancelled, with the time it was cancelled at (`cancelledAt`). A listed sale offers no action yet: cancelling a sale afterwards, for the organizer, is a use case to come ([Cancel a sale afterwards](cancel-a-sale-afterwards.md)). Listing the sales is an action of an event whose stand opened, a `ServedEvent` (`LIST_THE_SALES`, offered by `OpenEvent` and `ClosedEvent`), with its link (`listTheSales`) on the event: an event in preparation has no sales to list (`EventNotOpen`). `ListTheSales` reads the event of the association through `EventRepository.getServed`, then its sales through `SaleRepository.allOf`, which gives them in no particular order, and asks them their order (`Sales.mostRecentFirst()`): the order is a rule of the domain, not of the query. There is no filter and no paging.

The sales close the page of the report, « Bilan provisoire » or « Bilan », below the report itself: a section « Ventes » puts them under the day they were paid on (« dimanche 13 juin 2027 »), then under the hour (« 15 h »), in the order the API gives them, so that the organizer finds a sale among several hundred by its time. Each sale is folded at first, on its time, its payment method (« Espèces » or « Carte ») and its total; a cancelled sale is greyed, its total struck through, and reads « Annulée à 15:44 » without being opened (« Annulée le 14/06/2027 à 10:05 » when it was cancelled on another day). A sale opens on its items (« 2 × Limonade 25 cl ») and its cups (« 2 gobelets », « 1 gobelet », nothing without cups), and several sales can stay open. Without any sale, the report alone reads « Aucune vente enregistrée. » and there is no section « Ventes ». « Actualiser » reads the report and the sales again together: if either cannot be read, both stay as they were. If only the sales cannot be read when the page opens, the report still shows, and the section « Ventes » reads « Impossible de joindre le serveur. Réessayez. » with « Réessayer », which reads the sales alone again.

**Who.** The organizer alone, with a valid organizer session (see [Common behaviours](common-behaviours.md)), for an event of their association (see [List my events](list-my-events.md)). A volunteer never lists the sales.

```gherkin
Feature: List the sales
  During the service and once the stand is closed, the organizer lists every sale
  of the event, the most recent first, to check what was recorded and find a sale
  recorded by mistake.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And the cup deposit of « Fête du village » is 1,00 €

  Rule: The sales come the most recent first

    Example: Two sales
      Given « Fête du village » has a sale of 4,00 € paid in cash on 13/06/2027 at 15:42
      And a sale of 2,50 € paid by card on 13/06/2027 at 15:50
      When the organizer lists the sales of « Fête du village »
      Then they read the sale of 15:50, then the sale of 15:42

    Example: No sale yet
      Given « Fête du village » has no sale
      When the organizer lists the sales of « Fête du village »
      Then they read « Aucune vente enregistrée. »

  Rule: Each sale shows what was paid, how and when

    Example: A sale with items and cups
      Given « Fête du village » had an order of 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups paid by card on 13/06/2027 at 15:42
      When the organizer lists the sales of « Fête du village »
      Then they read a sale of « 8,50 € » paid « Carte » at « 15:42 »
      And it holds « 2 × Limonade 25 cl », « 1 × Crêpe » and « 2 gobelets »

  Rule: A cancelled sale is listed too, as cancelled

    Example: A cancelled sale shows when it was cancelled
      Given the sale of 4,00 € paid in cash at 15:42 was cancelled at 15:44
      When the organizer lists the sales of « Fête du village »
      Then they read the sale of 15:42 as « Annulée à 15:44 »

  Rule: The sales are listed while the stand is open and once it is closed

    Example: The stand is closed
      Given « Fête du village » has a sale of 4,00 € paid in cash at 15:42
      And the organizer closed the stand of « Fête du village »
      When the organizer lists the sales of « Fête du village »
      Then they read the sale of 15:42

    Example: An event in preparation does not offer to list its sales
      Given « Kermesse » is in preparation
      When the organizer shows « Kermesse »
      Then the event does not offer `LIST_THE_SALES`

    Example: Listing the sales of an event in preparation is refused
      Given « Kermesse » is in preparation
      When the organizer lists the sales of « Kermesse »
      Then the listing is refused as the stand is not open (`EventNotOpen`)

  Rule: Only the organizer of the association lists its sales

    Example: The event of another association
      Given « Tournoi » belongs to another association
      When the organizer lists the sales of « Tournoi »
      Then the listing is refused as the event is not found (`EventNotFound`)
```
