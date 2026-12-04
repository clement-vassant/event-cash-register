# List my events (`ListMyEvents`)

**What it does.** Every `Event` belongs to an organization (`OrganizationId`), the tenant of the app: an association, for instance. The organizer acts for the organization whose account they logged in to, and only ever sees or changes that organization's events: the event of another organization is refused as if it did not exist, by every use case that reads or changes an event (`ShowAnEvent`, `AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`, `SetTheCupDeposit`). « Mes événements » lists the organization's events, read through `ListMyEvents` (`EventSummaryView`: name, date, status). Each event links to its page (`self`), and the list carries the link `prepareAnEvent`, shown as « Nouvel événement » (« Préparer un événement » when there is no event yet). After logging in, the organizer lands on « Mes événements », and the top bar of the other organizer pages leads back to it (« Retour à mes événements »). « Today » is the date in UTC. For now there is one organization, set when the app is deployed (`ORGANIZATION_ID`); adding organizations and their accounts is a use case of its own.

**Who.** The organizer, with a valid organizer session whose subject is their `OrganizationId` (see [Organizer login](organizer-login.md) and [Common behaviours](common-behaviours.md)).

```gherkin
Feature: List my events

  Rule: An event belongs for good to the organization it was prepared for

    Example: A prepared event belongs to the organizer's organization
      Given the organizer is logged in for « Comité des fêtes »
      When they prepare « Marché de Noël »
      Then « Marché de Noël » belongs to « Comité des fêtes »

  Rule: The organizer only sees and changes the events of their organization

    Background:
      Given « Comité des fêtes » has « Marché de Noël »
      And « Amicale laïque » has « Loto »
      And the organizer is logged in for « Comité des fêtes »

    Example: Events of another organization are not listed
      When the organizer lists their events
      Then they get « Marché de Noël » only

    Example: The event of another organization is not found
      When the organizer shows « Loto »
      Then « Loto » is refused as not found (`EventNotFound`)
      And they read « Événement introuvable »

    Scenario Outline: The event of another organization cannot be changed
      When the organizer <changes> « Loto »
      Then « Loto » is refused as not found (`EventNotFound`)
      And « Loto » is unchanged

      Examples:
        | changes                            |
        | adds « Crêpe » to the menu of      |
        | revises « Limonade 25 cl » of      |
        | removes « Limonade 25 cl » from    |
        | sets to 1,00 € the cup deposit of  |

  Rule: Upcoming events come first, from the nearest; then past events, from the most recent

    Background:
      Given today is 04/12/2026

    Example: An event taking place today is still upcoming
      Given the organization has « Marché de Noël » on 04/12/2026
      And « Kermesse » on 20/06/2026
      When the organizer lists their events
      Then they get « Marché de Noël », then « Kermesse »

    Example: Upcoming events come before past events
      Given the organization has « Fête de l'école » on 14/06/2027
      And « Brocante » on 02/02/2027
      And « Kermesse » on 20/06/2026
      And « Vide-grenier » on 01/09/2026
      When the organizer lists their events
      Then they get « Brocante », « Fête de l'école », « Vide-grenier », then « Kermesse »

    Example: Events on the same date come by name
      Given the organization has « Loto » on 02/02/2027
      And « Brocante » on 02/02/2027
      When the organizer lists their events
      Then they get « Brocante », then « Loto »

    Example: An organization without events gets an empty list
      Given the organization has no event
      When the organizer lists their events
      Then they get no event

  Rule: « Mes événements » is where the organizer starts

    Example: The organizer lands on « Mes événements » after logging in
      When the organizer logs in
      Then they are on « Mes événements »

    Example: Each event shows its name, date and status
      Given the organization has « Fête de l'école » on 14/06/2027, in preparation
      When the organizer opens « Mes événements »
      Then they read « Fête de l'école », « lundi 14 juin 2027 » and « En préparation »

    Example: Choosing an event opens its page
      Given the organization has « Marché de Noël »
      When the organizer chooses « Marché de Noël » in « Mes événements »
      Then they are on the page of « Marché de Noël »

    Example: The organizer goes back to « Mes événements »
      Given the organizer is on the page of « Marché de Noël »
      When they choose « Retour à mes événements »
      Then they are on « Mes événements »

    Example: No event yet
      Given the organization has no event
      When the organizer opens « Mes événements »
      Then they read « Aucun événement pour l'instant. »
      And they are offered « Préparer un événement »

  Rule: The organizer prepares an event from « Mes événements » only when the list offers it

    Example: The list offers to prepare an event
      Given the list of events offers `prepareAnEvent`
      When the organizer chooses « Nouvel événement » in « Mes événements »
      Then they are on « Nouvel événement »

    Example: The list does not offer to prepare an event
      Given the list of events does not offer `prepareAnEvent`
      When the organizer opens « Mes événements »
      Then they are offered neither « Nouvel événement » nor « Préparer un événement »

  Rule: When the server cannot be reached, the organizer can try again

    Example: The events are listed once the server answers again
      Given the server could not be reached when the organizer opened « Mes événements »
      And the organization has « Marché de Noël »
      When the organizer tries again
      Then they read « Marché de Noël »

  Rule: A session from before events belonged to an organization is no longer accepted

    Example: An older session
      Given the organizer logged in before events belonged to an organization
      When they open « Mes événements »
      Then they are asked to log in again
```
