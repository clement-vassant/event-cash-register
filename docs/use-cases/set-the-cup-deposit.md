# UC3. Set the cup deposit (`StartLendingCups`, `StopLendingCups`, `SetTheCupDeposit`)

**What it does.** On these events, a customer takes a reusable cup, pays a deposit for it and gets the deposit back when they return the cup. The deposit is the same for every cup of the event, so the `Event` carries one `CupDeposit` (« Consigne gobelet »), not each `MenuItem`. Lending cups is optional, and a new event lends none (`CupDeposit.NONE`, `lendsCups()` is false). While the event is an `EventInPreparation`, the organizer says from the event page whether its stand lends cups, with a switch (« Prêter des gobelets consignés ») on the line « Consigne gobelet », applied at once with nothing to confirm, like the switch of the payment terminal ([Set the payment terminal](set-the-payment-terminal.md)). A stand that starts lending cups (`StartLendingCups`) starts at a cup deposit of 1,00 €, the starting cup deposit (`CupDeposit.STARTING`), decided by the domain and not by the screen; a stand that stops lending cups (`StopLendingCups`) has no cup deposit any more (« Consigne gobelet : aucune »), and its previous amount is not kept. While the stand lends cups, « Modifier » on the same line sets the amount (`SetTheCupDeposit`), typed in euros (« 1 » or « 1,00 »), usually a round one (1 € or 2 €), kept in cents like every amount, and strictly above 0: only the switch says that the stand lends no cups. Each of the three changes reads « Consigne gobelet enregistrée. » once saved. Every accepted change counts as a change of the event, even one that leaves the cup deposit as it was: the same amount set again, or the switch sent again from a page that was not up to date.

The cup deposit is read through `ShowAnEvent` (`EventView`), which carries, while the event is in preparation, the action `START_LENDING_CUPS` when its stand lends no cups, and `STOP_LENDING_CUPS` and `SET_THE_CUP_DEPOSIT` when it does; the API turns each into a link, the switch follows the one of the two it is given, and « Modifier » shows only with its link. The screen shows « aucune » from `lendsCups`, never compares the amount to 0 itself, and only checks that the amount typed is an amount; everything else is decided by the API. The cup deposit is frozen when the stand opens, like the prices ([Open the stand](open-the-stand.md)): the `OpenEvent` offers none of the three actions, and a change sent anyway is refused (`EventNotInPreparation`). The number of cups a customer takes is typed by the volunteer on each order, 0 included ([Take an order](take-an-order.md)).

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)).

```gherkin
Feature: Set the cup deposit
  A customer pays a deposit for a reusable cup and gets it back with the cup.
  The organizer says whether the stand lends cups, then at which cup deposit,
  the same for every cup of the event.

  Rule: Cup lending and the cup deposit can be set only while the event is in preparation

    Example: An event in preparation offers to say that its stand lends cups
      Given « Fête de l'école » is in preparation and its stand lends no cups
      When the organizer shows « Fête de l'école »
      Then the event offers `START_LENDING_CUPS`
      And its page shows the switch of « Consigne gobelet »

    Scenario Outline: The stand opened meanwhile
      Given the organizer is on the page of « Fête de l'école », with a cup deposit of 1,00 €
      And its stand was opened meanwhile
      When the organizer <changes>
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And they read « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. »
      And its page shows « Consigne gobelet : 1,00 € », with neither its switch nor « Modifier »

      Examples:
        | changes                               |
        | declares that its stand lends no cups |
        | sets its cup deposit to 2,00 €        |

    Example: The stand opened meanwhile, lending no cups
      Given the organizer is on the page of « Fête de l'école », whose stand lends no cups
      And its stand was opened meanwhile
      When the organizer declares that its stand lends cups
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And its page shows « Consigne gobelet : aucune », with no switch

  Rule: A new event lends no cups

    Example: A newly prepared event lends no cups
      Given « Fête de l'école » was just prepared
      When the organizer shows « Fête de l'école »
      Then its page shows « Consigne gobelet : aucune » under « Carte »

  Rule: A stand that starts lending cups starts at a cup deposit of 1,00 €, at once

    Example: The stand lends cups
      Given « Fête de l'école » is in preparation and its stand lends no cups
      When the organizer declares that its stand lends cups
      Then they read « Consigne gobelet enregistrée. »
      And its page shows « Consigne gobelet : 1,00 € », also once shown again

    Example: The stand lends cups again
      Given « Fête de l'école » is in preparation and its stand lent cups at 2,00 €, then stopped lending them
      When the organizer declares that its stand lends cups
      Then its page shows « Consigne gobelet : 1,00 € »

    Example: The stand already lends cups
      Given the organizer is on the page of « Fête de l'école », whose stand lends no cups
      And its cup deposit was set to 2,00 € meanwhile
      When the organizer declares that its stand lends cups
      Then its page shows « Consigne gobelet : 2,00 € »

  Rule: A stand that stops lending cups has no cup deposit any more, at once

    Example: The stand lends no cups after all
      Given « Fête de l'école » is in preparation with a cup deposit of 2,00 €
      When the organizer declares that its stand lends no cups
      Then they read « Consigne gobelet enregistrée. »
      And its page shows « Consigne gobelet : aucune », also once shown again

    Example: The stand already lends no cups
      Given the organizer is on the page of « Fête de l'école », with a cup deposit of 1,00 €
      And its stand stopped lending cups meanwhile
      When the organizer declares that its stand lends no cups
      Then its page shows « Consigne gobelet : aucune »

  Rule: The cup deposit is set only at a stand that lends cups

    Example: A stand that lends cups offers to set its cup deposit
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer shows « Fête de l'école »
      Then the event offers `SET_THE_CUP_DEPOSIT` and `STOP_LENDING_CUPS`
      And its page shows « Modifier » on « Consigne gobelet »

    Example: A stand that lends no cups does not offer to set its cup deposit
      Given « Fête de l'école » is in preparation and its stand lends no cups
      When the organizer shows « Fête de l'école »
      Then the event does not offer `SET_THE_CUP_DEPOSIT`
      And its page shows no « Modifier » on « Consigne gobelet »

    Example: The stand stopped lending cups meanwhile
      Given the organizer is on the page of « Fête de l'école », with a cup deposit of 1,00 €
      And its stand stopped lending cups meanwhile
      When the organizer sets its cup deposit to 2,00 €
      Then the change is refused as the event lends no cups (`EventLendsNoCups`)
      And they read « L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. »
      And its page shows « Consigne gobelet : aucune »

    Example: An invalid amount at a stand that stopped lending cups is refused as lending no cups
      Given « Fête de l'école » is in preparation and its stand lends no cups
      When its cup deposit is set to 0,00 €
      Then the change is refused as the event lends no cups (`EventLendsNoCups`), not as invalid

  Rule: Setting the cup deposit replaces it, whatever its previous amount

    Example: A new amount replaces the previous one
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to « 2 »
      Then they read « Consigne gobelet enregistrée. »
      And its page shows « Consigne gobelet : 2,00 € », also once shown again

    Example: Setting the same amount again is accepted
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to 1,00 €
      Then they read « Consigne gobelet enregistrée. »

  Rule: The cup deposit is strictly above 0

    Scenario Outline: A cup deposit of 0 or less is refused
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to <amount>
      Then the cup deposit is refused as invalid (`InvalidCupDeposit`)
      And they read « La consigne doit être supérieure à 0,00 €. »
      And the cup deposit of « Fête de l'école » is still 1,00 €

      Examples:
        | amount  |
        | 0,00 €  |
        | -1,00 € |

  Rule: The cup deposit typed must be an amount

    Scenario Outline: A cup deposit that is not an amount
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to « <typed> »
      Then they read « Montant invalide »
      And the cup deposit of « Fête de l'école » is still 1,00 €

      Examples:
        | typed   |
        |         |
        | un euro |

  Rule: A new amount is not saved until the organizer confirms

    Example: A cancelled change of the cup deposit
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer cancels setting its cup deposit to 2,00 €
      Then its page still shows « Consigne gobelet : 1,00 € »

  Rule: The event is read first: a change to an unknown event is refused, whatever the input

    Example: The cup deposit of an event that does not exist
      Given the organizer is setting the cup deposit of an event that does not exist
      When they set it to 1,00 €
      Then the change is refused as not found (`EventNotFound`)
      And, reading the event again, the page shows « Événement introuvable »

    Example: An invalid amount on an unknown event is refused as not found
      Given the organizer is setting the cup deposit of an event that does not exist
      When they set it to 0,00 €
      Then the change is refused as not found (`EventNotFound`), not as invalid

    Example: Cup lending of an event that does not exist
      Given the organizer is declaring whether the stand of an event that does not exist lends cups
      When they declare that it lends cups
      Then the change is refused as not found (`EventNotFound`)
```
