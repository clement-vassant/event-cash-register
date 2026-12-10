# Copy a menu (`CopyAMenu`)

> **Draft**: proposed spec, not validated yet; nothing of it is shipped.

**What it does.** An association often serves the same menu from one event to the next. While an `Event` is an `EventInPreparation` whose `Menu` is still empty, the organizer copies the menu of another event of their association (« Reprendre une carte »), rather than typing every item again. The copied menu holds the same items, in the same order, with the same names, categories and prices, each under a `MenuItemId` of its own; the organizer then adds, revises or removes items as usual ([Compose the menu](compose-the-menu.md)). Only the menu is copied: the cup deposit and the payment terminal of the event stay as they were. The other event does not change. Every event of the association whose menu has at least one item can be copied, whatever its status, in the order of « Mes événements » ([List my events](list-my-events.md)): `ShowAnEvent` reads them as `MenusToCopy`, a collection of the domain, and the `EventView` of an event in preparation with an empty menu carries them (`menusToCopy`), each with its number of items and its link `copyAMenu`; with no menu to copy, there is no link and nothing is offered. `CopyAMenu` reads the event to change (`EventRepository.getInPreparation`), then the event copied from (`EventRepository.getBy`, whatever its status), and asks the first to copy the menu of the second (`EventInPreparation.copyAMenu(menu)`), which draws a new `MenuItemId` for each item (`Menu.copied()`).

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)), between two events of their association.

```gherkin
Feature: Copy a menu
  An association often serves the same menu from one event to the next.
  The organizer starts the menu of a new event from the menu of another one,
  rather than typing every item again.

  Background:
    Given « Fête de l'école 2026 » has « Limonade 25 cl » in « Boissons » at 2,00 €, then « Crêpe » in « Nourriture » at 2,50 €
    And « Fête de l'école 2027 » is in preparation

  Rule: A menu is copied only into the empty menu of an event in preparation

    Example: An empty menu offers to copy a menu
      Given the menu of « Fête de l'école 2027 » is empty
      When the organizer shows « Fête de l'école 2027 »
      Then they are offered to copy the menu of « Fête de l'école 2026 »

    Example: A menu that holds an item is not offered a copy
      Given the menu of « Fête de l'école 2027 » holds « Café »
      When the organizer shows « Fête de l'école 2027 »
      Then they are not offered to copy a menu

    Example: An item added meanwhile
      Given the organizer is about to copy the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      And « Café » was added meanwhile to the menu of « Fête de l'école 2027 »
      When they copy the menu
      Then the copy is refused as the menu is not empty (`MenuNotEmpty`)
      And the menu of « Fête de l'école 2027 » still holds only « Café »

    Example: The stand opened meanwhile
      Given the organizer is about to copy the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      And the stand of « Fête de l'école 2027 » was opened meanwhile
      When they copy the menu
      Then the copy is refused as the event is no longer in preparation (`EventNotInPreparation`)

    Example: The menu of the event is checked before the menu copied from
      Given « Café » was added meanwhile to the menu of « Fête de l'école 2027 »
      And every item was removed meanwhile from the menu of « Fête de l'école 2026 »
      When the organizer copies the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the copy is refused as the menu is not empty (`MenuNotEmpty`)

  Rule: The copied menu holds the same items, in the same order, at the same prices

    Example: The menu of the last event, copied
      Given the menu of « Fête de l'école 2027 » is empty
      When the organizer copies the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the menu of « Fête de l'école 2027 » shows « Limonade 25 cl », « Boissons », « 2,00 € », then « Crêpe », « Nourriture », « 2,50 € »
      And they read « Carte de « Fête de l'école 2026 » reprise. »

  Rule: The copied items belong to the new event alone

    Example: Revising a copied item leaves the other event as it was
      Given the menu of « Fête de l'école 2026 » was copied into « Fête de l'école 2027 »
      When the organizer revises « Crêpe » of « Fête de l'école 2027 » to 3,00 €
      Then « Crêpe » is at 3,00 € in « Fête de l'école 2027 »
      And « Crêpe » is still at 2,50 € in « Fête de l'école 2026 »

  Rule: Only the menu is copied

    Example: The cup deposit and the payment terminal stay as they were
      Given « Fête de l'école 2026 » lends cups at 2,00 € and takes no card payments
      And « Fête de l'école 2027 » lends no cups and takes card payments
      When the organizer copies the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the page of « Fête de l'école 2027 » shows « Consigne gobelet : aucune »
      And « Paiement par carte bancaire : accepté »

  Rule: Any event of the association with at least one item on its menu can be copied, whatever its status

    Scenario Outline: The status of the event copied from
      Given « Fête de l'école 2026 » is <status>
      When the organizer copies the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the menu of « Fête de l'école 2027 » shows « Limonade 25 cl », then « Crêpe »

      Examples:
        | status                                  |
        | in preparation                          |
        | open                                    |
        | closed                                  |

    Example: Events with an empty menu are not offered
      Given « Loto » has an empty menu
      When the organizer chooses a menu to copy into « Fête de l'école 2027 »
      Then they are offered « Fête de l'école 2026 », « 2 articles »
      And they are not offered « Loto »

    Example: The events come in the order of « Mes événements »
      Given today is 10/12/2026
      And « Marché de Noël » on 19/12/2026 has « Vin chaud sans alcool » on its menu
      And « Fête de l'école 2026 » took place on 13/06/2026
      When the organizer chooses a menu to copy into « Fête de l'école 2027 »
      Then they are offered « Marché de Noël », then « Fête de l'école 2026 »

    Example: No other event has a menu to copy
      Given « Fête de l'école 2027 » is the only event of the association
      When the organizer shows « Fête de l'école 2027 »
      Then they are not offered to copy a menu

    Example: The menu copied from was emptied meanwhile
      Given the organizer is about to copy the menu of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      And every item was removed meanwhile from the menu of « Fête de l'école 2026 »
      When they copy the menu
      Then the copy is refused as there is no menu to copy (`NothingToCopy`)
      And the menu of « Fête de l'école 2027 » is still empty

  Rule: The menu of another association's event cannot be copied

    Example: The event copied from belongs to another association
      Given « Loto » belongs to « Amicale laïque », with « Crêpe » on its menu
      And the organizer is logged in for « Comité des fêtes »
      When they copy the menu of « Loto » into « Fête de l'école 2027 »
      Then « Loto » is refused as not found (`EventNotFound`)
      And the menu of « Fête de l'école 2027 » is still empty
```
