# UC4. Open the stand (`OpenTheStand`)

**What it does.** On the day, the organizer opens the stand (« Buvette ») of an `EventInPreparation` from its page: under the status, they choose « Ouvrir la buvette », then confirm in place (« Ouvrir la buvette ? », « Les prix, la consigne et le paiement par carte bancaire ne pourront plus être modifiés. », « Ouvrir » or « Annuler »). The event becomes an `OpenEvent`, with the status `OPEN` (« Ouverte »), and keeps its name, date, cash float, volunteer access code, `Menu`, `CupDeposit` and `PaymentTerminal` as they were prepared: from then on the menu, the cup deposit and the payment terminal are frozen: the `OpenEvent` offers no change, only to close its stand (`CLOSE_THE_STAND`) and to show its report (`SHOW_THE_EVENT_REPORT`), which are [UC10. Close the stand](close-the-stand.md), and to list its sales (`LIST_THE_SALES`, [UC11. List the sales](list-the-sales.md)). The stand opens only with at least one item on its menu: `EventInPreparation.canOpenTheStand()` decides both the action `OPEN_THE_STAND`, turned by the API into the link `openTheStand`, and `openTheStand()`, which refuses an empty menu (`EmptyMenu`). The use case reads the event through `EventRepository.getInPreparation`, which refuses an event no longer in preparation (`EventNotInPreparation`), asks it to open, then saves it; opening counts as a change of the event. Who opens, the date of the event (it does not condition opening), several stands open at once and reopening are product decisions shared with closing the stand, in [product-scope.md](../product-scope.md#ouverture-de-la-buvette); no opening time is recorded.

Once the stand is open, `ShowAnEvent` (`EventView`) carries the path of the volunteer cash register (`cashRegisterPath`, « Caisse bénévoles »), absent while the event is in preparation. From it, the page shows « Partager la caisse aux bénévoles »: a QR code of the link to that page, the link itself, « Copier le lien » and the « Code d'accès bénévoles ». A volunteer who scans the QR code lands on « Caisse bénévoles », where they are asked for the volunteer access code (see [Enter the cash register](enter-the-cash-register.md)). Taking orders, marking an item sold out and closing the stand ([Close the stand](close-the-stand.md)) are not part of this use case.

**Who.** The organizer alone, with a valid organizer session (see [Common behaviours](common-behaviours.md)), for an event of their association (see [List my events](list-my-events.md)).

```gherkin
Feature: Open the stand
  On the day, the organizer opens the stand of an event in preparation.
  From then on the prices, the cup deposit and the payment terminal are frozen.

  Rule: Only an event in preparation whose menu holds an item offers to open its stand

    Example: An event with an item on its menu offers to open its stand
      Given « Fête du village » is in preparation with « Limonade 25 cl » on its menu
      When the organizer shows « Fête du village »
      Then the event offers `OPEN_THE_STAND`
      And its page shows « Ouvrir la buvette »

    Example: An empty menu does not offer to open the stand, and the page says why
      Given « Fête du village » is in preparation with an empty menu
      When the organizer shows « Fête du village »
      Then the event does not offer `OPEN_THE_STAND`
      And they read « Ajoutez au moins un article pour ouvrir la buvette. »

  Rule: Opening the stand makes the event open, as it was prepared

    Example: The stand opens
      Given « Fête du village » is in preparation with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €, and a cup deposit of 1,00 €
      When the organizer opens the stand of « Fête du village »
      Then its page shows « Ouverte »
      And its menu still shows « Limonade 25 cl » at « 2,00 € », then « Crêpe » at « 2,50 € »
      And « Consigne gobelet : 1,00 € »

  Rule: Once the stand is open, the menu, the cup deposit and the payment terminal are frozen

    Example: An open event offers no change
      Given the stand of « Fête du village » is open
      When the organizer shows « Fête du village »
      Then the event offers only `CLOSE_THE_STAND`, `SHOW_THE_EVENT_REPORT` and `LIST_THE_SALES`
      And its page shows neither « Ajouter un article », « Modifier » nor « Retirer »

    Scenario Outline: A change sent anyway is refused
      Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 € and a cup deposit of 1,00 €
      When the organizer <changes>
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And « Fête du village » is unchanged

      Examples:
        | changes                              |
        | adds « Crêpe » to its menu           |
        | revises « Limonade 25 cl » to 2,50 € |
        | removes « Limonade 25 cl »           |
        | sets its cup deposit to 2,00 €       |
        | declares that its stand lends no cups |
        | declares that its stand has no payment terminal |

  Rule: A stand already open is not opened again

    Example: Opening the stand twice
      Given the stand of « Fête du village » is open
      When the organizer opens the stand of « Fête du village »
      Then the opening is refused as the event is no longer in preparation (`EventNotInPreparation`)

  Rule: A stand with an empty menu is not opened

    Example: The menu is empty
      Given « Fête du village » is in preparation with an empty menu
      When the organizer opens the stand of « Fête du village »
      Then the opening is refused as the menu is empty (`EmptyMenu`)
      And « Fête du village » is still in preparation

  Rule: Nothing changes until the organizer confirms

    Example: The organizer cancels opening the stand
      Given « Fête du village » is in preparation with « Limonade 25 cl » on its menu
      When the organizer cancels opening the stand of « Fête du village »
      Then its page still shows « En préparation »

  Rule: An open event shares its volunteer cash register

    Example: The page of an open event shares its cash register
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      When the organizer shows « Fête du village »
      Then its page shows « Partager la caisse aux bénévoles »
      And a QR code of the link to its volunteer cash register
      And 4821 as « Code d'accès bénévoles »

    Example: An event in preparation shares no cash register yet
      Given « Fête du village » is in preparation with « Limonade 25 cl » on its menu
      When the organizer shows « Fête du village »
      Then its page does not show « Partager la caisse aux bénévoles »

    Example: A volunteer who scans the QR code is asked for the volunteer access code
      Given the stand of « Fête du village » is open
      When a volunteer follows the link of its volunteer cash register
      Then they are asked for the volunteer access code

  Rule: The event is read before its menu: opening an unknown event is refused

    Example: The event does not exist
      Given the organizer is opening the stand of an event that does not exist
      When they confirm
      Then the opening is refused as not found (`EventNotFound`)
```

A change of the menu, of the cup deposit or of the payment terminal refused because the stand opened meanwhile is told on the page of the event: see [Compose the menu](compose-the-menu.md), [Set the cup deposit](set-the-cup-deposit.md) and [Set the payment terminal](set-the-payment-terminal.md).
