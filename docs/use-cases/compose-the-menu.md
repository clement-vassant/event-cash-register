# UC2. Compose the menu (`AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`)

**What it does.** While the `Event` is an `EventInPreparation`, the organizer composes its `Menu` from the event page (« Carte »). They add a `MenuItem` (« Ajouter un article »): its `MenuItemName`, its `Category` (`DRINK` « Boissons » or `FOOD` « Nourriture ») and its `Price`. They revise an item in its row (« Modifier »): a revision replaces the whole item, which keeps its `MenuItemId` and its place on the menu. They remove an item (« Retirer ») after confirming. Items are shown in the order they were added, which is the order of the cash register (see [Enter the cash register](enter-the-cash-register.md)). The menu is read through `ShowAnEvent` (`EventView`), which loads the `Event` aggregate and carries its `availableActions`: `ADD_A_MENU_ITEM` on the event, `REVISE_A_MENU_ITEM` and `REMOVE_A_MENU_ITEM` on each item, turned by the API into the links `addAMenuItem`, `reviseAMenuItem` and `removeAMenuItem`. The event is read first, then the item is checked as typed, then against the names already on the menu; every change starts from the menu as it is saved. The screen only checks that the price typed is an amount (« Montant invalide »); everything else is decided by the API ([api.md](../api.md)). Once the stand is open ([Open the stand](open-the-stand.md)), the menu is frozen: the `OpenEvent` offers none of these actions, and a change sent anyway is refused as the event is no longer in preparation (`EventNotInPreparation`).

**Who.** The organizer, with a valid organizer session (see [Common behaviours](common-behaviours.md)).

```gherkin
Feature: Compose the menu

  Background:
    Given « Fête du village » is in preparation

  Rule: The menu can be composed only while the event is in preparation

    Example: An event in preparation offers to add, revise and remove items
      Given its menu holds « Limonade 25 cl »
      When the organizer shows « Fête du village »
      Then the event offers `ADD_A_MENU_ITEM`
      And « Limonade 25 cl » offers `REVISE_A_MENU_ITEM` and `REMOVE_A_MENU_ITEM`
      And its page shows « Ajouter un article »
      And « Modifier » and « Retirer » on « Limonade 25 cl »

    Scenario Outline: The stand opened meanwhile
      Given the organizer is on the page of « Fête du village », with « Limonade 25 cl » at 2,00 € on its menu
      And its stand was opened meanwhile
      When the organizer <changes>
      Then the change is refused as the event is no longer in preparation (`EventNotInPreparation`)
      And they read « La buvette est ouverte : la carte, la consigne et le paiement par carte bancaire ne se modifient plus. »
      And they see « Fête du village » as it is now saved, « Ouverte », with « Limonade 25 cl » at « 2,00 € »

      Examples:
        | changes                              |
        | adds « Crêpe »                       |
        | revises « Limonade 25 cl » to 2,50 € |
        | removes « Limonade 25 cl »           |

  Rule: An added item goes after the items already on the menu

    Example: The first item of an empty menu
      Given its menu is empty
      When the organizer adds « Limonade 25 cl » in « Boissons » at 2,00 €
      Then the menu shows « Limonade 25 cl », « Boissons », « 2,00 € »
      And they read « « Limonade 25 cl » ajouté à la carte. »

    Example: A new item comes after the others, with an id of its own
      Given its menu holds « Limonade 25 cl », then « Café »
      When the organizer adds « Crêpe »
      Then the menu shows « Limonade 25 cl », « Café », then « Crêpe »
      And « Crêpe » has a `MenuItemId` of its own

  Rule: The add form keeps the category for the next item

    Example: The next item starts in the same category
      When the organizer adds « Limonade 25 cl » in « Boissons » at 2,00 €
      Then « Ajouter un article » is ready for the next item in « Boissons », with no name and no price

  Rule: Refusals of the name and the price are reported at once, before the names on the menu are checked

    Example: An empty name and a price of 0 are refused together
      When the organizer adds an item with no name at 0,00 €
      Then the item is refused as having an empty name (`EmptyMenuItemName`) and an invalid price (`InvalidPrice`)
      And nothing is saved

    Example: A name already on the menu is not checked while the price is refused
      Given its menu holds « Cola 33 cl »
      When the organizer adds « Cola 33 cl » at 0,00 €
      Then the item is refused only as having an invalid price (`InvalidPrice`)

  Rule: The item name is 40 characters at most, counted in characters

    Scenario Outline: The length of the item name
      When the organizer adds an item whose name is <name>
      Then the item <outcome>

      Examples:
        | name                                   | outcome                                          |
        | 40 characters long                     | is added                                         |
        | 40 emoji, each taking two UTF-16 units | is added                                         |
        | 41 characters long                     | is refused as too long (`MenuItemNameTooLong`)   |

  Rule: The price is strictly above 0

    Example: One cent is enough
      When the organizer adds « Limonade 25 cl » at 0,01 €
      Then the menu shows « Limonade 25 cl » at « 0,01 € »

    Example: A price of 0 is refused
      When the organizer adds « Limonade 25 cl » at 0,00 €
      Then the item is refused as having an invalid price (`InvalidPrice`)
      And they read « Le prix doit être supérieur à 0,00 €. »

  Rule: The item name is saved trimmed, with single spaces, in its composed Unicode form, in the case typed

    Example: A name typed loosely is saved cleanly
      When the organizer adds « Café Crème », typed with spaces around it, three spaces inside and a decomposed « é »
      Then it is saved as « Café Crème », in its composed form

  Rule: The item name is unique on the menu, ignoring case, spaces and Unicode form; accents count

    Scenario Outline: A name already on the menu is refused
      Given its menu holds « Limonade 25 cl »
      When the organizer adds « <name> »
      Then the item is refused as already on the menu (`MenuItemNameAlreadyTaken`)
      And they read « Un article porte déjà ce nom sur la carte. »
      And the menu still holds only « Limonade 25 cl », also once shown again

      Examples:
        | name             | differs by     |
        | Limonade 25 cl   | nothing        |
        | limonade 25 CL   | case           |
        | Limonade  25 cl  | inner spaces   |

    Example: Accents make two names
      Given its menu holds « Crepe »
      When the organizer adds « Crêpe »
      Then the menu shows « Crepe », then « Crêpe »

    Scenario Outline: A revised item may keep its own name
      Given its menu holds « Limonade 25 cl »
      When the organizer revises « Limonade 25 cl » into « <name> »
      Then the menu shows « <name> »

      Examples:
        | name           | as                     |
        | Limonade 25 cl | its own name           |
        | LIMONADE 25 CL | only its case changed  |

    Example: The name of a removed item is free again
      Given « Limonade 25 cl » was removed from its menu
      When the organizer adds « Limonade 25 cl »
      Then the menu shows « Limonade 25 cl »

  Rule: Two events may each have an item of the same name

    Example: Another event already has an item of that name
      Given « Fête de l'école » has « Limonade 25 cl » on its menu
      When the organizer adds « Limonade 25 cl » to « Fête du village »
      Then the menu of « Fête du village » shows « Limonade 25 cl »

  Rule: A revised item is checked like an added one

    Scenario Outline: A revision that is refused
      Given its menu holds « Limonade 25 cl »
      And « Café » at 1,50 €
      When the organizer revises « Café » into <name> at <price>
      Then the revision is refused as <refusal>
      And « Café » is still at 1,50 €

      Examples:
        | name               | price  | refusal                                                                 |
        | « Limonade 25 cl » | 1,50 € | already on the menu (`MenuItemNameAlreadyTaken`)                        |
        | an empty name      | 1,50 € | having an empty name (`EmptyMenuItemName`)                              |
        | 41 characters      | 1,50 € | too long (`MenuItemNameTooLong`)                                        |
        | « Café »           | 0,00 € | having an invalid price (`InvalidPrice`)                                |
        | an empty name      | 0,00 € | having an empty name (`EmptyMenuItemName`) and an invalid price (`InvalidPrice`) |

  Rule: A revision replaces the whole item, which keeps its place on the menu

    Example: A revised item keeps its place
      Given its menu holds « Cafe creme », then « Limonade 25 cl »
      When the organizer revises « Cafe creme » into « Café crème » at 2,50 €
      Then the menu shows « Café crème » at « 2,50 € », then « Limonade 25 cl »
      And it still does once shown again

    Example: The category can be revised
      Given its menu holds « Crêpe » in « Boissons »
      When the organizer revises « Crêpe » into « Nourriture »
      Then « Crêpe » is tagged « Nourriture »

  Rule: A removed item leaves the menu

    Example: Removing an item
      Given its menu holds « Limonade 25 cl »
      And « Crêpe »
      When the organizer removes « Limonade 25 cl »
      Then the menu shows only « Crêpe »

    Example: Removing the last item
      Given its menu holds only « Crêpe »
      When the organizer removes « Crêpe »
      Then the menu is empty

  Rule: Nothing changes until the organizer confirms

    Example: A removal is confirmed first
      Given its menu holds « Limonade 25 cl »
      When the organizer asks to remove « Limonade 25 cl »
      Then they are asked « Retirer « Limonade 25 cl » de la carte ? »

    Scenario Outline: A cancelled change
      Given its menu holds « Limonade 25 cl » at 2,00 €
      When the organizer cancels <change>
      Then the menu still shows « Limonade 25 cl » at « 2,00 € »

      Examples:
        | change                                          |
        | revising « Limonade 25 cl » into « Citronnade » |
        | removing « Limonade 25 cl »                     |

  Rule: The item to revise or remove is on the menu

    Scenario Outline: An item no longer on the menu
      Given « Limonade 25 cl » is no longer on its menu
      When the organizer <changes> « Limonade 25 cl »
      Then the change is refused as not on the menu (`MenuItemNotFound`)
      And they read « Cet article n'est plus sur la carte. »
      And they see the menu as it is now saved

      Examples:
        | changes |
        | revises |
        | removes |

  Rule: The event is read first: a change to an unknown event is refused, whatever the input

    Scenario Outline: The event does not exist
      Given the organizer is changing the menu of an event that does not exist
      When they <change>
      Then the change is refused as not found (`EventNotFound`)
      And, reading the event again, the page shows « Événement introuvable »

      Examples:
        | change                     |
        | add « Limonade 25 cl »     |
        | add an item with no name   |
        | revise « Limonade 25 cl »  |
        | remove « Limonade 25 cl »  |
```

An item sold out during service is not shipped yet.
