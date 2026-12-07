# UC1. Prepare an event (`PrepareAnEvent`)

**What it does.** The organizer prepares an `Event` before the big day: its `EventName`, `EventDate`, `CashFloat` and the `VolunteerAccessCode` volunteers will type on their phones. The event is born as an `EventInPreparation` (status `IN_PREPARATION`, « En préparation » on screen), with an empty menu. The answer carries its `EventId` and its `self` link, and the organizer lands on the event page, read through `ShowAnEvent` (`EventView`), which shows all of this, volunteer access code included. The volunteer access code need not be unique across events: the link of the cash register carries the `EventId`, and the code is checked for that event only (see [Enter the cash register](enter-the-cash-register.md)). Refusals are checked together in `EventInPreparation.prepare()`. The screen only checks that the cash float is an amount; a missing or malformed date is refused when the API reads the request, not as a business refusal.

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md) and [Organizer login](organizer-login.md)).

```gherkin
Feature: Prepare an event

  Rule: A prepared event is born in preparation, with an empty menu

    Example: The organizer lands on the page of the event they prepared
      When the organizer prepares « Fête du village » on 14/06/2027, with a cash float of 150,00 € and the volunteer access code 4821
      Then « Fête du village » is saved in preparation, under an `EventId` of its own
      And the organizer is on its page, which shows « En préparation », « lundi 14 juin 2027 » and « 150,00 € »
      And its « Carte » reads « Aucun article sur la carte pour l'instant. »

    Example: The volunteer access code shows in clear on the event page
      Given « Fête du village » was prepared with the volunteer access code 4821
      When the organizer shows « Fête du village »
      Then they read 4821 under « Code d'accès bénévoles »

  Rule: Every refusal is reported at once, and no event is saved

    Example: A blank name, a short access code and a negative cash float are refused together
      When the organizer prepares an event with a blank name, the volunteer access code 12 and a cash float of -10,00 €
      Then the event is refused as having an empty name (`EmptyEventName`), a negative cash float (`NegativeCashFloat`) and an invalid volunteer access code (`InvalidVolunteerAccessCode`)
      And no event is saved

    Example: Each refusal shows under what it refuses, and what was typed is kept
      When the organizer prepares an event with no name and the volunteer access code 12
      Then they read « Le nom de l'événement est obligatoire. » under the name
      And « Le code d'accès doit contenir 4 à 6 chiffres. » under the volunteer access code
      And no message under the date or the cash float
      And every value they typed is kept

  Rule: The event name is not blank once trimmed, and is saved without its surrounding spaces

    Example: Spaces around the name are dropped
      When the organizer prepares « Fête du village », typed with spaces around it
      Then the event is saved as « Fête du village »

  Rule: The event name is 80 characters at most, counted in characters

    Scenario Outline: The length of the event name
      When the organizer prepares an event whose name is <name>
      Then the event <outcome>

      Examples:
        | name                                          | outcome                                         |
        | 80 characters long                            | is prepared                                     |
        | 80 emoji, each taking two UTF-16 units        | is prepared                                     |
        | 81 characters long                            | is refused as too long (`EventNameTooLong`)     |

  Rule: The cash float is 0 or more

    Example: A cash float of 0 is accepted
      When the organizer prepares « Fête du village » with a cash float of 0,00 €
      Then « Fête du village » is prepared with a cash float of 0,00 €

    Example: A negative cash float is refused
      When the organizer prepares « Fête du village » with a cash float of -10,00 €
      Then the event is refused as having a negative cash float (`NegativeCashFloat`)
      And they read « Le fond de caisse ne peut pas être négatif. »
      And no event is saved

  Rule: The volunteer access code is 4 to 6 digits, leading zeros kept

    Example: A leading zero is kept
      When the organizer prepares « Fête du village » with the volunteer access code 0482
      Then they read 0482 under « Code d'accès bénévoles »

  Rule: A past event date is accepted

    Example: An event dated last year is prepared
      Given today is 04/12/2026
      When the organizer prepares « Fête du village » on 14/06/2025
      Then « Fête du village » is prepared

  Rule: The cash float typed must be an amount

    Scenario Outline: A cash float that is not an amount
      When the organizer prepares « Fête du village » with the cash float « <typed> »
      Then they read « Montant invalide » under the cash float
      And no event is prepared

      Examples:
        | typed     |
        |           |
        | dix euros |

  Rule: The event date must be given

    Example: A missing date
      When the organizer prepares « Fête du village » with no date
      Then they read « Date invalide » under the date
      And no event is prepared

  Rule: Showing an unknown event is refused

    Example: The event does not exist
      Given the organizer follows the link of an event that does not exist
      When they show it
      Then it is refused as not found (`EventNotFound`)
      And they read « Événement introuvable », with « Retour à mes événements »

  Rule: The volunteer access code never shows in the logs

    Example: The access code is hidden in its text form
      Given « Fête du village » was prepared with the volunteer access code 4821
      When its volunteer access code is written to the logs
      Then the logs do not show 4821
```
