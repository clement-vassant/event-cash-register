# UC3. Set the cup deposit (`SetTheCupDeposit`)

**What it does.** On these events, a customer takes a reusable cup, pays a deposit for it and gets the deposit back when they return the cup. The deposit is the same for every cup of the event, so the `Event` carries one `CupDeposit` (« Consigne gobelet »), not each `MenuItem`. While the event is an `EventInPreparation`, the organizer sets it from the event page, where it shows under « Carte » (« Consigne gobelet », « Modifier »). Lending cups is optional: a cup deposit of 0 means the stand does not lend cups (`lendsCups()` is false). The amount is typed in euros (« 1 » or « 1,00 »), usually a round one (1 € or 2 €), and kept in cents like every amount. Setting the same amount again counts as a change of the event. The cup deposit is read through `ShowAnEvent` (`EventView`), which carries the action `SET_THE_CUP_DEPOSIT` while the event is in preparation, turned by the API into the link `setTheCupDeposit`; the screen shows « aucune » from `lendsCups` and never compares the amount to 0 itself. The screen only checks that the amount typed is an amount; everything else is decided by the API. The cup deposit is frozen when the stand opens, like the prices ([Open the stand](open-the-stand.md)): the `OpenEvent` no longer offers `SET_THE_CUP_DEPOSIT`, and a change sent anyway is refused (`EventNotInPreparation`). The number of cups a customer takes is typed by the volunteer on each order, 0 included (UC5); returning cups is UC8.

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)).

```gherkin
Feature: Set the cup deposit

  Rule: The cup deposit can be set only while the event is in preparation

    Example: An event in preparation offers to set its cup deposit
      Given « Fête de l'école » is in preparation
      When the organizer shows « Fête de l'école »
      Then the event offers `SET_THE_CUP_DEPOSIT`
      And its page shows « Modifier » on « Consigne gobelet »

    Example: The stand opened meanwhile
      Given the organizer is on the page of « Fête de l'école », with a cup deposit of 1,00 €
      And its stand was opened meanwhile
      When the organizer sets its cup deposit to 2,00 €
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And they read « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. »
      And its page shows « Consigne gobelet : 1,00 € », with no « Modifier »

  Rule: A new event has a cup deposit of 0: the stand does not lend cups

    Example: A newly prepared event lends no cups
      Given « Fête de l'école » was just prepared
      When the organizer shows « Fête de l'école »
      Then its cup deposit is 0,00 €
      And its page shows « Consigne gobelet : aucune » under « Carte »

  Rule: Above 0 the stand lends cups; at 0 it does not

    Example: Setting a cup deposit makes the stand lend cups
      Given « Fête de l'école » is in preparation with a cup deposit of 0,00 €
      When the organizer sets its cup deposit to 1,00 €
      Then they read « Consigne gobelet enregistrée. »
      And its page shows « Consigne gobelet : 1,00 € », also once shown again

    Example: A cup deposit set back to 0 stops lending cups
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to « 0 »
      Then its page shows « Consigne gobelet : aucune »

  Rule: Setting the cup deposit replaces it, whatever its previous amount

    Example: A new amount replaces the previous one
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to « 2 »
      Then its page shows « Consigne gobelet : 2,00 € »

    Example: Setting the same amount again is accepted
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to 1,00 €
      Then they read « Consigne gobelet enregistrée. »

  Rule: The cup deposit is 0 or more

    Example: A negative cup deposit is refused
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer sets its cup deposit to -1,00 €
      Then the cup deposit is refused as negative (`NegativeCupDeposit`)
      And they read « La consigne ne peut pas être négative. »
      And the cup deposit of « Fête de l'école » is still 1,00 €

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

  Rule: Nothing changes until the organizer confirms

    Example: A cancelled change of the cup deposit
      Given « Fête de l'école » is in preparation with a cup deposit of 1,00 €
      When the organizer cancels setting its cup deposit to 2,00 €
      Then its page still shows « Consigne gobelet : 1,00 € »

  Rule: The event is read before the amount: a change to an unknown event is refused

    Example: The event does not exist
      Given the organizer is setting the cup deposit of an event that does not exist
      When they set it to 1,00 €
      Then the change is refused as not found (`EventNotFound`)
      And, reading the event again, the page shows « Événement introuvable »

    Example: A negative amount on an unknown event is refused as not found
      Given the organizer is setting the cup deposit of an event that does not exist
      When they set it to -1,00 €
      Then the change is refused as not found (`EventNotFound`), not as negative
```
