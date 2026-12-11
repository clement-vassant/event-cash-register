# Copy a stand setup (`CopyAStandSetup`)

**What it does.** An association often runs its stand the same way from one event to the next. While an `Event` is an `EventInPreparation` whose `Menu` is still empty, the organizer copies the stand setup of another event of their association (`StandSetup`, « Reprendre la carte et les réglages d'un événement »): its menu, its cup deposit and its payment terminal, the three things that opening the stand freezes. The copied menu holds the same items, in the same order, with the same names, categories and prices, each under a `MenuItemId` of its own; the cup deposit and the payment terminal of the event take those of the other event. Everything copied then belongs to the event alone: the organizer changes it as usual until the stand opens ([Compose the menu](compose-the-menu.md), [Set the cup deposit](set-the-cup-deposit.md), [Set the payment terminal](set-the-payment-terminal.md)), and the other event does not change. The name, date, cash float and volunteer access code are never copied. Every event of the association whose menu has at least one item can be copied from, whatever its status, in the order of « Mes événements » ([List my events](list-my-events.md)): `ShowAnEvent` reads them as `StandSetupsToCopy`, a collection of the domain, and the `EventView` of an event in preparation with an empty menu carries them (`standSetupsToCopy`), each with its number of items, its cup deposit, its payment terminal and its link `copyAStandSetup`; with nothing to copy, there is no link and nothing is offered. `CopyAStandSetup` reads the event to change (`EventRepository.getInPreparation`), then the event copied from (`EventRepository.getBy`, whatever its status), and asks the first to copy the stand setup of the second (`EventInPreparation.copyAStandSetup(setup)`), which draws a new `MenuItemId` for each item (`Menu.copied()`). On the event page, the offer shows above the payment terminal line, in a region « Reprendre la carte et les réglages d'un événement » with the button « Choisir un événement »; a dialog lists the events to copy from (name, date, number of items, cup deposit, payment terminal), then shows what the event will take, each setting with « au lieu de : » the current one, or « comme maintenant » when it does not change, before « Reprendre ». Once copied, the page reads « Carte et réglages de « Fête de l'école 2026 » repris. ».

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)), between two events of their association.

```gherkin
Feature: Copy a stand setup
  An association often runs its stand the same way from one event to the next.
  The organizer starts a new event from the menu, the cup deposit and the payment
  terminal of another one, rather than setting them all again.

  Background:
    Given « Fête de l'école 2026 » has « Limonade 25 cl » in « Boissons » at 2,00 €, then « Crêpe » in « Nourriture » at 2,50 €
    And « Fête de l'école 2027 » is in preparation

  Rule: A stand setup is copied only into an event in preparation whose menu is empty

    Example: An empty menu offers to copy a stand setup
      Given the menu of « Fête de l'école 2027 » is empty
      When the organizer shows « Fête de l'école 2027 »
      Then they are offered to copy the stand setup of « Fête de l'école 2026 »

    Example: A menu that holds an item is not offered a copy
      Given the menu of « Fête de l'école 2027 » holds « Café »
      When the organizer shows « Fête de l'école 2027 »
      Then they are not offered to copy a stand setup

    Example: An item added meanwhile
      Given « Café » was added meanwhile to the menu of « Fête de l'école 2027 »
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the copy is refused as the menu is not empty (`MenuNotEmpty`)
      And the menu of « Fête de l'école 2027 » still holds only « Café »

    Example: The stand opened meanwhile
      Given the stand of « Fête de l'école 2027 » was opened meanwhile
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the copy is refused as the event is no longer in preparation (`EventNotInPreparation`)

    Example: The menu of the event is checked before the menu copied from
      Given « Café » was added meanwhile to the menu of « Fête de l'école 2027 »
      And every item was removed meanwhile from the menu of « Fête de l'école 2026 »
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the copy is refused as the menu is not empty (`MenuNotEmpty`)

  Rule: The copied menu holds the same items, in the same order, at the same prices

    Example: The menu of the last event, copied
      Given the menu of « Fête de l'école 2027 » is empty
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the menu of « Fête de l'école 2027 » shows « Limonade 25 cl », « Boissons », « 2,00 € », then « Crêpe », « Nourriture », « 2,50 € »

  Rule: The cup deposit and the payment terminal are copied with the menu

    Example: A stand that lends cups and takes no card payments
      Given « Fête de l'école 2026 » lends cups at 2,00 € and takes no card payments
      And « Fête de l'école 2027 » lends no cups and takes card payments
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the page of « Fête de l'école 2027 » shows « Consigne gobelet : 2,00 € »
      And « Paiement par carte bancaire : non accepté »

    Example: A stand that lends no cups
      Given « Fête de l'école 2026 » lends no cups
      And « Fête de l'école 2027 » lends cups at 1,50 €
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the page of « Fête de l'école 2027 » shows « Consigne gobelet : aucune »

  Rule: What is copied belongs to the new event alone, and changes until its stand opens

    Scenario Outline: A change after the copy leaves the other event as it was
      Given the stand setup of « Fête de l'école 2026 » was copied into « Fête de l'école 2027 »
      When the organizer <changes> of « Fête de l'école 2027 »
      Then « Fête de l'école 2027 » shows <now>
      And « Fête de l'école 2026 » still shows <before>

      Examples:
        | changes                                 | now                                        | before                                 |
        | revises « Crêpe » to 3,00 €             | « Crêpe » at « 3,00 € »                    | « Crêpe » at « 2,50 € »                |
        | sets to 1,00 € the cup deposit          | « Consigne gobelet : 1,00 € »              | « Consigne gobelet : 2,00 € »          |
        | accepts card payments                   | « Paiement par carte bancaire : accepté »  | « Paiement par carte bancaire : non accepté » |

  Rule: Any event of the association with at least one item on its menu can be copied from, whatever its status

    Scenario Outline: The status of the event copied from
      Given « Fête de l'école 2026 » is <status>
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the menu of « Fête de l'école 2027 » shows « Limonade 25 cl », then « Crêpe »

      Examples:
        | status         |
        | in preparation |
        | open           |
        | closed         |

    Example: Events with an empty menu are not offered
      Given « Loto » has an empty menu and lends cups at 1,00 €
      When the organizer chooses a stand setup to copy into « Fête de l'école 2027 »
      Then they are offered « Fête de l'école 2026 », « 2 articles »
      And they are not offered « Loto »

    Example: The events come in the order of « Mes événements »
      Given today is 10/12/2026
      And « Marché de Noël » on 19/12/2026 has « Vin chaud sans alcool » on its menu
      And « Fête de l'école 2026 » took place on 13/06/2026
      When the organizer chooses a stand setup to copy into « Fête de l'école 2027 »
      Then they are offered « Marché de Noël », then « Fête de l'école 2026 »

    Example: No other event has a menu to copy
      Given « Fête de l'école 2027 » is the only event of the association
      When the organizer shows « Fête de l'école 2027 »
      Then they are not offered to copy a stand setup

    Example: The menu copied from was emptied meanwhile
      Given every item was removed meanwhile from the menu of « Fête de l'école 2026 »
      When the organizer copies the stand setup of « Fête de l'école 2026 » into « Fête de l'école 2027 »
      Then the copy is refused as there is no menu to copy (`NothingToCopy`)
      And the menu of « Fête de l'école 2027 » is still empty

  Rule: The stand setup of another association's event cannot be copied

    Example: The event copied from belongs to another association
      Given « Loto » belongs to « Amicale laïque », with « Crêpe » on its menu
      And the organizer is logged in for « Comité des fêtes »
      When they copy the stand setup of « Loto » into « Fête de l'école 2027 »
      Then « Loto » is refused as not found (`EventNotFound`)
      And the menu of « Fête de l'école 2027 » is still empty
```
