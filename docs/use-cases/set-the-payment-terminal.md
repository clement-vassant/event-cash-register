# Set the payment terminal (`SetThePaymentTerminal`)

**What it does.** Some stands have a payment terminal for card payments, others take cash only. While the event is an `EventInPreparation`, the organizer says from the event page whether its stand has a payment terminal (`PaymentTerminal`: `AVAILABLE` or `NONE`), whatever its brand: the app never names the terminal and does not drive it. The setting shows in a frame of its own, between the details of the event and « Carte », as « Paiement par carte bancaire : accepté » or « Paiement par carte bancaire : non accepté ». « Modifier » opens in place the choice between « Accepté » and « Non accepté », with « Enregistrer » and « Annuler »; once saved, the page reads « Paiement par carte bancaire enregistré. ». A new event has a payment terminal (`PaymentTerminal.AVAILABLE`), and no value can be refused. Setting the same value again counts as a change of the event.

The payment terminal is read through `ShowAnEvent` (`EventView.paymentTerminal`), which carries the action `SET_THE_PAYMENT_TERMINAL` while the event is in preparation, turned by the API into the link `setThePaymentTerminal`. `SetThePaymentTerminal` reads the event through `EventRepository.getInPreparation`, which refuses an unknown event (`EventNotFound`) and an event no longer in preparation (`EventNotInPreparation`), asks it to set its payment terminal (`setThePaymentTerminal`), then saves it. The setting is frozen when the stand opens, like the menu and the cup deposit ([Open the stand](open-the-stand.md)): the `OpenEvent` no longer offers `SET_THE_PAYMENT_TERMINAL`, and a change sent anyway is refused (`EventNotInPreparation`). The open stand carries the setting of its event: a stand that has no payment terminal offers cash only at its cash register, and refuses a card payment sent anyway ([Pay an order](pay-an-order.md)). Changing the setting during service is not part of this use case ([product-scope.md](../product-scope.md#encaissement)).

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)), for an event of their association (see [List my events](list-my-events.md)).

```gherkin
Feature: Set the payment terminal
  The organizer says whether the stand has a payment terminal, whatever its brand.
  A stand that has none offers cash only at its cash register.

  Rule: The payment terminal can be set only while the event is in preparation

    Example: An event in preparation offers to set its payment terminal
      Given « Fête de l'école » is in preparation
      When the organizer shows « Fête de l'école »
      Then the event offers `SET_THE_PAYMENT_TERMINAL`
      And its page shows « Modifier » on « Paiement par carte bancaire »

    Example: The stand opened meanwhile
      Given the organizer is on the page of « Fête de l'école », whose stand has a payment terminal
      And its stand was opened meanwhile
      When the organizer declares that its stand has no payment terminal, « Non accepté »
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And they read « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. »
      And its page shows « Paiement par carte bancaire : accepté », with no « Modifier »

  Rule: A new event has a payment terminal

    Example: A newly prepared event has a payment terminal
      Given « Fête de l'école » was just prepared
      When the organizer shows « Fête de l'école »
      Then its page shows « Paiement par carte bancaire : accepté »

  Rule: Setting the payment terminal replaces it

    Example: The stand has no payment terminal after all
      Given « Fête de l'école » is in preparation and its stand has a payment terminal
      When the organizer declares that its stand has no payment terminal, « Non accepté »
      Then they read « Paiement par carte bancaire enregistré. »
      And its page shows « Paiement par carte bancaire : non accepté », also once shown again

    Example: The stand has a payment terminal again
      Given « Fête de l'école » is in preparation and its stand has no payment terminal
      When the organizer declares that its stand has a payment terminal, « Accepté »
      Then its page shows « Paiement par carte bancaire : accepté »

  Rule: A change to an unknown event is refused

    Example: The event does not exist
      Given the organizer is setting the payment terminal of an event that does not exist
      When they declare that its stand has no payment terminal
      Then the change is refused as not found (`EventNotFound`)
```
