# List my events (`ListMyEvents`)

**What it does.** Every `Event` belongs to an association (`AssociationId`), the tenant of the app: a sports club or any other non-profit association. The organizer acts for the association whose account they logged in to, and only ever sees or changes that association's events: the event of another association is refused as if it did not exist, by every use case that reads or changes an event (`ShowAnEvent`, `AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`, `SetTheCupDeposit`, `SetThePaymentTerminal`, `OpenTheStand`, `CloseTheStand`, `ShowTheEventReport`). « Mes événements » lists the association's events, read through `ListMyEvents` (`EventSummaryView`: name, date, status, « En préparation », « Ouverte » or « Clôturée »); `MyEvents`, the collection of their `EventSummary`, puts them in order. Each event links to its page (`self`), and the list carries the link `prepareAnEvent`, shown as « Nouvel événement » (« Préparer un événement » when there is no event yet). After logging in, the organizer lands on « Mes événements », and the top bar of the other organizer pages leads back to it (« Retour à mes événements »), except the report of an event, whose top bar leads back to the event (« Retour à l'événement »). « Today » is the date in UTC. For now there is one association, set when the app is deployed (`ASSOCIATION_ID`); adding associations and their accounts is a use case of its own.

**Who.** The organizer, with a valid organizer session whose subject is their `AssociationId` (see [Organizer login](organizer-login.md) and [Common behaviours](common-behaviours.md)).

```gherkin
Feature: List my events

  Rule: An event belongs for good to the association it was prepared for

    Example: A prepared event belongs to the organizer's association
      Given the organizer is logged in for « Comité des fêtes »
      When they prepare « Marché de Noël »
      Then « Marché de Noël » belongs to « Comité des fêtes »

  Rule: The organizer only sees and changes the events of their association

    Background:
      Given « Comité des fêtes » has « Marché de Noël »
      And « Amicale laïque » has « Loto », with « Limonade 25 cl » on its menu
      And the organizer is logged in for « Comité des fêtes »

    Example: Events of another association are not listed
      When the organizer lists their events
      Then they get « Marché de Noël » only

    Example: The event of another association is not found
      When the organizer shows « Loto »
      Then « Loto » is refused as not found (`EventNotFound`)
      And they read « Événement introuvable »

    Scenario Outline: The event of another association cannot be changed
      When the organizer <changes> « Loto »
      Then « Loto » is refused as not found (`EventNotFound`)
      And « Loto » is unchanged

      Examples:
        | changes                            |
        | adds « Crêpe » to the menu of      |
        | revises « Limonade 25 cl » of      |
        | removes « Limonade 25 cl » from    |
        | sets to 1,00 € the cup deposit of  |
        | opens the stand of                 |
        | closes the stand of                |

  Rule: Upcoming events come first, from the nearest; then past events, from the most recent

    Background:
      Given today is 04/12/2026

    Example: An event taking place today is still upcoming
      Given the association has « Marché de Noël » on 04/12/2026
      And « Brocante » on 02/02/2027
      When the organizer lists their events
      Then they get « Marché de Noël », then « Brocante »

    Example: Upcoming events come before past events
      Given the association has « Fête de l'école » on 14/06/2027
      And « Brocante » on 02/02/2027
      And « Kermesse » on 20/06/2026
      And « Vide-grenier » on 01/09/2026
      When the organizer lists their events
      Then they get « Brocante », « Fête de l'école », « Vide-grenier », then « Kermesse »

    Example: Events on the same date come by name
      Given the association has « Loto » on 02/02/2027
      And « Brocante » on 02/02/2027
      When the organizer lists their events
      Then they get « Brocante », then « Loto »

    Example: Names come in alphabetical order, whatever their case and accents
      Given the association has « Zumba », « Éclairs en fête », « apéro concert » and « Escape game » on 02/02/2027
      When the organizer lists their events
      Then they get « apéro concert », « Éclairs en fête », « Escape game », then « Zumba »

  Rule: Each event shows its name, date and status, and leads to its page

    Example: An event in preparation
      Given the association has « Fête de l'école » on 14/06/2027, in preparation
      When the organizer lists their events
      Then they read « Fête de l'école », « lundi 14 juin 2027 » and « En préparation »

    Example: An event whose stand is open
      Given the association has « Marché de Noël » on 04/12/2026, its stand open
      When the organizer lists their events
      Then they read « Marché de Noël » and « Ouverte »

    Example: An event whose stand is closed
      Given the association has « Marché de Noël » on 04/12/2026, its stand closed
      When the organizer lists their events
      Then they read « Marché de Noël » and « Clôturée »

    Example: Choosing an event opens its page
      Given the association has « Marché de Noël »
      When the organizer chooses « Marché de Noël » in « Mes événements »
      Then they are on the page of « Marché de Noël »

    Example: The organizer goes back to « Mes événements »
      Given the organizer is on the page of « Marché de Noël »
      When they choose « Retour à mes événements »
      Then they are on « Mes événements »

  Rule: An association without events is told so

    Example: No event yet
      Given the association has no event
      When the organizer lists their events
      Then they read « Aucun événement pour l'instant. »

  Rule: The organizer prepares an event from « Mes événements » only when the list offers it

    Example: The list offers to prepare an event
      Given the list of events offers `prepareAnEvent`
      When the organizer chooses « Nouvel événement » in « Mes événements »
      Then they are on « Nouvel événement »

    Example: With no event yet, the list offers « Préparer un événement »
      Given the association has no event
      And the list of events offers `prepareAnEvent`
      When the organizer lists their events
      Then they are offered « Préparer un événement »

    Example: The list does not offer to prepare an event
      Given the list of events does not offer `prepareAnEvent`
      When the organizer lists their events
      Then they are offered neither « Nouvel événement » nor « Préparer un événement »

  Rule: When the server cannot be reached, the organizer can try again

    Example: The events are listed once the server answers again
      Given the server could not be reached when the organizer listed their events
      And the association has « Marché de Noël »
      When the organizer tries again
      Then they read « Marché de Noël »

  Rule: A session from before events belonged to an association is no longer accepted

    Example: An older session
      Given the organizer logged in before events belonged to an association
      When they list their events
      Then they read « Votre session a expiré, reconnectez-vous » on the login page
```
