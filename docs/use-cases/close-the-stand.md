# UC10. Close the stand (`CloseTheStand`, `ShowTheEventReport`)

**What it does.** At the end of the event, the organizer closes the stand of an `OpenEvent` from its page: they choose « Clôturer la buvette », then confirm in a dialog (« Clôturer la buvette ? », « Plus aucune vente ne pourra être enregistrée et les bénévoles n'auront plus accès à la caisse. La clôture est définitive. », « Clôturer la buvette » or « Garder la buvette ouverte »). The event becomes a `ClosedEvent`, with the status `CLOSED` (« Clôturée ») and the time its stand was closed at (`closedAt`), read on the clock of the server; it keeps everything else as it was served. Closing is final: a closed event offers neither to open nor to close its stand, only its report and its sales (`LIST_THE_SALES`, see [List the sales](list-the-sales.md)). `CloseTheStand` reads the event through `EventRepository.getOpen`, which refuses an event still in preparation (`EventNotOpen`) and an event already closed (`StandClosed`), asks it to close its stand at the time of the server, then saves it; closing counts as a change of the event. An open event offers `CLOSE_THE_STAND` whatever it sold.

The stand of a closed event is a `ClosedStand`: the page of the event no longer shares the cash register, and entering the cash register, showing it, taking an order, paying one, cancelling a sale and returning cups are each refused as the stand is closed (`StandClosed`). Only an open stand cancels a sale (`OpenStand.cancelASale`), as only an open stand records one. A volunteer still in the cash register is not told at once: at their next exchange with the server they read « La caisse est fermée. » instead of the menu, their order and the cups they counted as returned. Their session is not revoked: it just opens nothing any more.

`ShowTheEventReport` reads the report of the event (`EventReport`, `EventReportView`, « Bilan »), computed each time it is read, never stored, from the sales of the event (`Sales`, read through `SaleRepository.allOf`), its cup returns (`CupReturns`, read through `CupReturnRepository.allOf`, see [Return cups](return-cups.md)), its cash float and its frozen menu: the number of sales, the total paid (cup deposits included) and its split between cash and card, the cash the cash box should hold (the cash float plus the sales paid in cash, less the cup deposits refunded, always in cash), each item of the menu, in its order, with the quantity sold and its amount (`ReportLine`), the cups lent with the cup deposits paid, the cups returned with the cup deposits refunded, the cups not returned (the cups lent less the cups returned, below 0 when more cups came back than the sales hold), and, apart, the cancelled sales, which count in no total. An open event and a closed event both offer it (`SHOW_THE_EVENT_REPORT`); an event in preparation has none (`EventNotOpen`). While the stand is open the report is provisional (`provisional`, « Bilan provisoire ») and moves with each sale: the organizer reads it again with « Actualiser », and reads when it was computed (« Calculé à 22:47 »); once the stand is closed the report is final (« Bilan »), as no sale is recorded any more and no volunteer cancels one; it moves only when the organizer cancels a sale afterwards ([Cancel a sale afterwards](cancel-a-sale-afterwards.md)). A payment that reached the server at the very moment of the closing may still be recorded: it then shows in the report the next time it is read, no sale is ever lost. The cash counted and its discrepancy with the expected cash are not part of this use case.

**Who.** The organizer alone, with a valid organizer session (see [Common behaviours](common-behaviours.md)), for an event of their association (see [List my events](list-my-events.md)). A volunteer never reads the report.

```gherkin
Feature: Close the stand
  At the end of the event, the organizer closes the stand: from then on nothing is
  sold or cancelled at the cash register and no volunteer gets in. During the service and once the stand
  is closed, the organizer shows the report of the event to count the cash box: what
  was paid in cash and by card, the cash the cash box should hold, and what was
  sold, item by item.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And the cup deposit of « Fête du village » is 1,00 €

  Rule: Only an event whose stand is open offers to close it

    Example: An open event offers to close its stand
      When the organizer shows « Fête du village »
      Then the event offers `CLOSE_THE_STAND`
      And its page shows « Clôturer la buvette »

    Example: An event in preparation does not offer to close its stand
      Given « Kermesse » is in preparation
      When the organizer shows « Kermesse »
      Then the event does not offer `CLOSE_THE_STAND`

  Rule: The stand closes only once the organizer confirms

    Example: The organizer is asked before the stand closes
      When the organizer starts closing the stand of « Fête du village »
      Then they read « Clôturer la buvette ? »
      And « Plus aucune vente ne pourra être enregistrée et les bénévoles n'auront plus accès à la caisse. La clôture est définitive. »
      And the stand of « Fête du village » is still open

    Example: Keeping the stand open
      When the organizer starts closing the stand of « Fête du village » but keeps it open
      Then its page still shows « Ouverte »

  Rule: Closing the stand makes the event closed, as it was served

    Example: The stand closes
      When the organizer closes the stand of « Fête du village »
      Then its page shows « Clôturée »
      And its menu still shows « Limonade 25 cl » at « 2,00 € », then « Crêpe » at « 2,50 € »

    Example: A stand that sold nothing closes too
      Given « Fête du village » has no sale
      When the organizer closes the stand of « Fête du village »
      Then its page shows « Clôturée »

    Example: The closed event keeps the time its stand was closed at
      When the organizer closes the stand of « Fête du village » on 13/06/2027 at 23:10
      Then they read « Clôturée le 13/06/2027 à 23:10 »

  Rule: Closing is final: a closed event offers neither to open nor to close its stand

    Example: A closed event only offers its report
      Given the organizer closed the stand of « Fête du village »
      When the organizer shows « Fête du village »
      Then the event offers only `SHOW_THE_EVENT_REPORT` and `LIST_THE_SALES`
      And its page shows neither « Ouvrir la buvette » nor « Clôturer la buvette »

    Scenario Outline: A change sent anyway is refused
      Given the organizer closed the stand of « Fête du village »
      When the organizer <changes>
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And the stand of « Fête du village » is still closed

      Examples:
        | changes                     |
        | opens its stand             |
        | adds « Gaufre » to its menu |

  Rule: A stand that is not open is not closed

    Example: Closing the stand twice
      Given the organizer closed the stand of « Fête du village » on 13/06/2027 at 23:10
      When the organizer closes the stand of « Fête du village »
      Then the closing is refused as the stand is closed (`StandClosed`)
      And they still read « Clôturée le 13/06/2027 à 23:10 »

    Example: The event is still in preparation
      Given « Kermesse » is in preparation
      When the organizer closes the stand of « Kermesse »
      Then the closing is refused as the stand is not open (`EventNotOpen`)
      And « Kermesse » is still in preparation

  Rule: A closed stand no longer shares its cash register and lets no volunteer in

    Example: The page of a closed event no longer shares its cash register
      Given the organizer closed the stand of « Fête du village »
      When the organizer shows « Fête du village »
      Then its page does not show « Partager la caisse aux bénévoles »

    Example: The right code no longer opens the cash register
      Given the volunteer access code of « Fête du village » is 4821
      And the organizer closed the stand of « Fête du village »
      When a volunteer enters its cash register with 4821
      Then the entry is refused as the stand is closed (`StandClosed`)
      And they read « La caisse est fermée. »

  Rule: A volunteer still in the cash register is told the stand is closed, and sells nothing more

    Background:
      Given a volunteer is in the cash register of « Fête du village »

    Example: The volunteer comes back to the cash register of a closed stand
      Given the organizer closed the stand of « Fête du village »
      When the volunteer comes back to its cash register
      Then they read « La caisse est fermée. »
      And they read neither « Limonade 25 cl » nor « Crêpe »

    Example: The stand closes during an order
      Given the order holds 2 « Limonade 25 cl »
      And the organizer closed the stand of « Fête du village » since
      When the volunteer adds « Crêpe » to the order
      Then they read « La caisse est fermée. »
      And they no longer read their order

    Example: A payment sent after the stand closed records no sale
      Given the order holds 2 « Limonade 25 cl »
      And the organizer closed the stand of « Fête du village » since
      When the volunteer has the order paid in cash
      Then the payment is refused as the stand is closed (`StandClosed`)
      And they read « La caisse est fermée. »
      And no sale is recorded

  Rule: Once the stand is closed, a sale is no longer cancelled

    Example: The stand closes while the volunteer still reads « Vente enregistrée »
      Given a volunteer just had an order of 2 « Limonade 25 cl » paid in cash
      And the organizer closed the stand of « Fête du village » since
      When the volunteer cancels the sale and confirms
      Then the cancellation is refused as the stand is closed (`StandClosed`)
      And they read « La caisse est fermée. »
      And the sale of 4,00 € paid in cash is not cancelled

  Rule: Once the stand is closed, returned cups are no longer refunded

    Example: The stand closes while the volunteer counts returned cups
      Given the returned cups are at 2
      And the organizer closed the stand of « Fête du village » since
      When the volunteer refunds the returned cups
      Then the cup return is refused as the stand is closed (`StandClosed`)
      And they read « La caisse est fermée. »
      And no cup return is recorded

  Rule: The organizer shows the report while the stand is open, and once it is closed

    Example: During the service, the report is provisional
      Given « Fête du village » has a sale of 4,00 € paid in cash
      When the organizer shows the report of « Fête du village »
      Then they read « Bilan provisoire »
      And « Total encaissé : 4,00 € »

    Example: Once the stand is closed, the report is final
      Given « Fête du village » has a sale of 4,00 € paid in cash
      And the organizer closed the stand of « Fête du village »
      When the organizer shows the report of « Fête du village »
      Then they read « Bilan », no longer « Bilan provisoire »
      And « Total encaissé : 4,00 € »

    Example: An event in preparation offers no report
      Given « Kermesse » is in preparation
      When the organizer shows « Kermesse »
      Then the event does not offer `SHOW_THE_EVENT_REPORT`

    Example: The report of an event in preparation, asked for anyway, is refused
      Given « Kermesse » is in preparation
      When the organizer shows the report of « Kermesse »
      Then the report is refused as the stand is not open (`EventNotOpen`)

  Rule: The total paid adds up the sales, cup deposits included, and is split by payment method

    Example: Sales paid in cash and by card
      Given « Fête du village » has a sale of 2 « Limonade 25 cl », 1 « Crêpe » and 2 cups paid in cash
      And a sale of 1 « Crêpe » paid by card
      When the organizer shows the report of « Fête du village »
      Then they read « Total encaissé : 11,00 € »
      And « Espèces : 8,50 € »
      And « Carte : 2,50 € »

    Example: No sale
      Given « Fête du village » has no sale
      When the organizer shows the report of « Fête du village »
      Then they read « Aucune vente enregistrée. »
      And « Total encaissé : 0,00 € »

    Example: The sales of another event do not count
      Given « Fête du village » has a sale of 4,00 € paid in cash
      And « Kermesse » has a sale of 2,50 € paid in cash
      When the organizer shows the report of « Fête du village »
      Then they read « Total encaissé : 4,00 € »

  Rule: A cancelled sale counts in no total, and is told apart

    Background:
      Given « Fête du village » has a sale of 1 « Limonade 25 cl » and 1 cup paid in cash
      And a cancelled sale of 2 « Limonade 25 cl » and 2 cups paid in cash

    Example: A cancelled sale counts neither in the total, the items nor the cups
      When the organizer shows the report of « Fête du village »
      Then they read « Total encaissé : 3,00 € »
      And the report lists « Limonade 25 cl » sold 1 time for « 2,00 € »
      And « Gobelets prêtés : 1 »

    Example: Cancelled sales are counted apart
      When the organizer shows the report of « Fête du village »
      Then they read « 1 vente »
      And « 1 vente annulée : 6,00 € »

    Example: The cash of a cancelled sale is not expected in the cash box
      Given the cash float of « Fête du village » is 50,00 €
      When the organizer shows the report of « Fête du village »
      Then they read « Espèces attendues dans la caisse : 53,00 € »

  Rule: The expected cash is the cash float plus the sales paid in cash, less the cup deposits refunded

    Background:
      Given the cash float of « Fête du village » is 50,00 €

    Example: Cash sales add to the cash float, card sales do not
      Given « Fête du village » has a sale of 8,50 € paid in cash
      And a sale of 2,50 € paid by card
      When the organizer shows the report of « Fête du village »
      Then they read « Espèces attendues dans la caisse : 58,50 € »

    Example: With no sale, the cash box should hold the cash float
      Given « Fête du village » has no sale
      When the organizer shows the report of « Fête du village »
      Then they read « Espèces attendues dans la caisse : 50,00 € »

    Example: Cup deposits refunded come out of the cash box, even those paid by card
      Given « Fête du village » has a sale of 2 « Limonade 25 cl » and 2 cups paid by card
      And a cup return of 2 cups
      When the organizer shows the report of « Fête du village »
      Then they read « Espèces attendues dans la caisse : 48,00 € »

  Rule: The detail lists every item of the menu, in the order of the menu, with the quantity sold and its amount

    Example: Quantities of an item add up across sales
      Given « Fête du village » has a sale of 2 « Limonade 25 cl » and 1 « Crêpe » paid in cash
      And a sale of 1 « Crêpe » paid by card
      When the organizer shows the report of « Fête du village »
      Then the report lists « Limonade 25 cl » sold 2 times for « 4,00 € »
      And « Crêpe » sold 2 times for « 5,00 € »
      And they read « Articles : 9,00 € »

    Example: Items come in the order of the menu, not of the sales
      Given « Fête du village » has a sale of 1 « Crêpe », then a sale of 1 « Limonade 25 cl »
      When the organizer shows the report of « Fête du village »
      Then the report lists « Limonade 25 cl », then « Crêpe »

    Example: An item nobody bought shows at 0
      Given « Fête du village » has a sale of 2 « Limonade 25 cl » paid in cash
      When the organizer shows the report of « Fête du village »
      Then the report lists « Crêpe » sold 0 times for « 0,00 € »

  Rule: Cup deposits are counted apart from the items

    Example: Cups lent and cup deposits collected
      Given « Fête du village » has a sale of 2 « Limonade 25 cl » and 2 cups paid in cash
      And a sale of 1 « Limonade 25 cl » and 1 cup paid by card
      When the organizer shows the report of « Fête du village »
      Then they read « Gobelets prêtés : 3 »
      And « Consignes encaissées : 3,00 € »
      And « Articles : 6,00 € »

    Example: A sale of cups alone counts in the cup deposits, not in the items
      Given « Fête du village » has a sale of 2 cups paid in cash
      When the organizer shows the report of « Fête du village »
      Then they read « Articles : 0,00 € »
      And « Consignes encaissées : 2,00 € »
      And « Total encaissé : 2,00 € »

    Example: A stand that lends no cups shows no cups
      Given the stand of « Tournoi de pétanque » is open with « Crêpe » at 2,50 € and a cup deposit of 0
      And « Tournoi de pétanque » has a sale of 1 « Crêpe » paid in cash
      When the organizer shows the report of « Tournoi de pétanque »
      Then they read neither « Gobelets prêtés » nor « Consignes encaissées »

  Rule: The cups not returned are the cups lent less the cups returned

    Example: Cups returned and cups not returned
      Given « Fête du village » has a sale of 3 « Limonade 25 cl » and 3 cups paid in cash
      And a cup return of 2 cups
      When the organizer shows the report of « Fête du village »
      Then they read « Gobelets rendus : 2 »
      And « Consignes rendues : 2,00 € »
      And « Gobelets non rendus : 1 »

    Example: More cups came back than the sales hold
      Given « Fête du village » has a sale of 1 cup paid in cash
      And a cup return of 3 cups
      When the organizer shows the report of « Fête du village »
      Then they read « Gobelets non rendus : -2 »
```

