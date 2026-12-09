# Set the payment terminal (`SetThePaymentTerminal`)

> **Draft.** This spec is proposed and not validated yet: nothing here is implemented.

**What it does.** While the event is an `EventInPreparation`, the organizer says from the event page whether its stand has a payment terminal (`PaymentTerminal`, shown as « Paiement par carte bancaire : accepté » or « non accepté »), whatever its brand. A new event has one. The setting is frozen when the stand opens, like the menu and the cup deposit ([Open the stand](open-the-stand.md)). A stand that has no payment terminal offers cash only at its cash register ([Pay an order](pay-an-order.md)).

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)).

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
      When the organizer declares that its stand has no payment terminal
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
      When the organizer declares that its stand has no payment terminal
      Then they read « Paiement par carte bancaire enregistré. »
      And its page shows « Paiement par carte bancaire : non accepté », also once shown again

    Example: The stand has a payment terminal again
      Given « Fête de l'école » is in preparation and its stand has no payment terminal
      When the organizer declares that its stand has a payment terminal
      Then its page shows « Paiement par carte bancaire : accepté »

  Rule: A change to an unknown event is refused

    Example: The event does not exist
      Given the organizer is setting the payment terminal of an event that does not exist
      When they declare that its stand has no payment terminal
      Then the change is refused as not found (`EventNotFound`)
```
