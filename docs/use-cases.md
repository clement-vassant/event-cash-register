# Use cases

The living spec of each shipped use case, written in the ubiquitous language of the code (class, use case and error names, glossary terms in [glossary.md](glossary.md)). French appears only for on-screen labels, quoted (« Nouvel événement »).

A use case is shipped when its tests pass. For each use case, this file says what the implementation must do, as a Gherkin `Feature`: a short description (what it does, who), then each business rule as a `Rule:`, illustrated by one or more `Example:`s. It does not name tests: each example must be covered by a test at the right level (use case, integration, repository, screen or end-to-end), and the tests are found in the code. Scenarios are declarative: they say what the user does and observes, never how (no clicks, fields, routes or HTTP codes; a refusal is named by its domain error); each example illustrates one rule, with one `When` and real data that matters to the outcome. Behaviours shared by every use case (no valid session, server unreachable, event changed meanwhile, an action whose link is missing) are written once, in a « Common behaviours » section, rather than in each use case. The `bdd-writer` agent holds the full formulation rules.

## Common behaviours

What holds for every organizer screen and every write of the use cases below; a use case comes back to it only where it departs from it. The organizer needs a valid organizer session (see [Organizer login](#organizer-login)); without one the API refuses the request, and the front forgets the session token and sends the organizer to the login page, then back to where they were. The screen decides no action itself: it shows a button or a form only when the event carries the link of that action (`availableActions`, turned into `_links` by the API, see [api-conventions.md](api-conventions.md)).

```gherkin
Feature: Common behaviours

  Rule: Without an organizer session, the organizer is asked for the password

    Example: A visitor who is not logged in is sent to the login page
      Given a visitor who is not logged in
      When they open « Nouvel événement »
      Then they are on the login page

    Example: A tab without a session is not told the session expired
      Given a tab that holds no organizer session
      When the organizer shows « Fête du village »
      Then they are asked for the organizer password
      And they are not told « Votre session a expiré, reconnectez-vous »

  Rule: When the session is no longer accepted, the organizer is told it expired

    Example: An event page shown again after the session expired
      Given the organizer is on the page of « Fête du village »
      And their session is no longer accepted
      When they show « Fête du village » again
      Then they read « Votre session a expiré, reconnectez-vous » on the login page

    Scenario Outline: A write made after the session expired
      Given the organizer's session is no longer accepted
      When they <write>
      Then the change is refused
      And they read « Votre session a expiré, reconnectez-vous » on the login page

      Examples:
        | write                                                      |
        | prepare « Fête du village »                                |
        | add « Limonade 25 cl » to the menu of « Fête du village »  |
        | revise « Limonade 25 cl »                                  |
        | remove « Limonade 25 cl »                                  |
        | set the cup deposit of « Fête du village » to 1,00 €       |

  Rule: Once logged in again, the organizer is back where they were

    Scenario Outline: Back where the session was asked for
      Given the organizer was sent to the login page from <where>
      When they log in with the organizer password
      Then they are back on <page>

      Examples:
        | where                                                          | page                                            |
        | the page of « Fête du village », opened with a query string    | that page, query string included                |
        | the page of « Fête du village », shown after the session expired | the page of « Fête du village »               |
        | « Nouvel événement », while preparing an event                 | « Nouvel événement »                            |
        | the page of « Fête du village », while changing its menu       | the page of « Fête du village »                 |
        | the page of « Fête du village », while setting its cup deposit | the page of « Fête du village »                 |

  Rule: A change is refused if another organizer saved the same event between its read and its save

    Scenario Outline: Another organizer changed the event meanwhile
      Given another organizer saved a change of « Fête du village » after the organizer read it
      When the organizer <changes>
      Then the change is refused as made meanwhile (`EventChangedMeanwhile`)
      And they read « <message> »
      And they see <what> as it is now saved

      Examples:
        | changes                              | message                                                              | what      |
        | adds « Crêpe » to its menu           | La carte a été modifiée entre-temps. Vérifiez-la puis recommencez.   | the menu  |
        | revises « Limonade 25 cl »           | La carte a été modifiée entre-temps. Vérifiez-la puis recommencez.   | the menu  |
        | removes « Limonade 25 cl »           | La carte a été modifiée entre-temps. Vérifiez-la puis recommencez.   | the menu  |
        | sets its cup deposit to 1,00 €       | L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. | the event |

  Rule: When the server cannot be reached, the organizer is told and keeps what they typed

    Scenario Outline: The server cannot be reached
      Given the server cannot be reached
      When the organizer <changes>
      Then they read « Impossible de joindre le serveur. Réessayez. »
      And what they typed is kept

      Examples:
        | changes                                              |
        | prepares « Fête du village »                         |
        | adds « Limonade 25 cl » to the menu                  |
        | revises « Limonade 25 cl »                           |
        | removes « Limonade 25 cl »                           |
        | sets the cup deposit of « Fête du village » to 1,00 € |

  Rule: An action shows on screen only when the event offers it

    Scenario Outline: An action the event does not offer has no button
      Given « Fête du village » does not offer <action>
      When the organizer shows « Fête du village »
      Then its page has no <control>

      Examples:
        | action                                      | control                                     |
        | `ADD_A_MENU_ITEM`                           | « Ajouter un article »                      |
        | `REVISE_A_MENU_ITEM` on « Limonade 25 cl »  | « Modifier » on « Limonade 25 cl »          |
        | `REMOVE_A_MENU_ITEM` on « Limonade 25 cl »  | « Retirer » on « Limonade 25 cl »           |
        | `SET_THE_CUP_DEPOSIT`                       | « Modifier » on « Consigne gobelet »        |
```

## UC1. Prepare an event (`PrepareAnEvent`)

**What it does.** The organizer prepares an `Event` before the big day: its `EventName`, `EventDate`, `CashFloat` and the `VolunteerAccessCode` volunteers will type on their phones. The event is born as an `EventInPreparation` (status `IN_PREPARATION`, « En préparation » on screen), with an empty menu. The answer carries its `EventId` and its `self` link, and the organizer lands on the event page, read through `ShowAnEvent` (`EventView`), which shows all of this, volunteer access code included. The volunteer access code need not be unique across events: the till link carries the `EventId`. Refusals are checked together in `EventInPreparation.prepare()`. The screen only checks that the cash float is an amount; a missing or malformed date is refused when the API reads the request, not as a business refusal.

**Who.** The organizer, with a valid organizer session (see Common behaviours and Organizer login).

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
      And they read « Événement introuvable », with « Préparer un nouvel événement »

  Rule: The volunteer access code never shows in the logs

    Example: The access code is hidden in its text form
      Given « Fête du village » was prepared with the volunteer access code 4821
      When its volunteer access code is written to the logs
      Then the logs do not show 4821
```

### Organizer login

Not a use case class of its own: the organizer session guards every organizer screen and write. The organizer logs in with the single password `ORGANIZER_PASSWORD` and holds a session token (a JWT with the `ORGANIZER` scope, valid 12 hours). What happens without a valid session is in Common behaviours.

```gherkin
Feature: Log in as the organizer

  Rule: The organizer password opens the admin for 12 hours

    Example: The right password opens « Nouvel événement »
      Given the organizer is on the login page
      When they log in with the organizer password
      Then they are on « Nouvel événement », with « Se déconnecter »
      And their session lasts 12 hours

  Rule: A wrong password is refused

    Example: The organizer types a wrong password
      Given the organizer is on the login page
      When they log in with a wrong password
      Then they read « Mot de passe incorrect »
      And the password is emptied
      And they are still on the login page

  Rule: Only an unexpired organizer session token signed by the app is accepted

    Scenario Outline: A session token that is refused
      Given a session token that is <flaw>
      When it reaches the API
      Then the API refuses it

      Examples:
        | flaw                              |
        | expired                           |
        | tampered with                     |
        | signed by someone else            |
        | without the `ORGANIZER` scope     |
        | without an expiry                 |
        | malformed                         |

  Rule: Logging out ends the session

    Example: The organizer logs out
      Given the organizer is logged in
      When they choose « Se déconnecter »
      Then they are on the login page
      And the page of « Fête du village » asks for the password again
```

## UC2. Compose the menu (`AddAMenuItem`, `ReviseAMenuItem`, `RemoveAMenuItem`)

**What it does.** While the `Event` is an `EventInPreparation`, the organizer composes its `Menu` from the event page (« Carte »). They add a `MenuItem` (« Ajouter un article »): its `MenuItemName`, its `Category` (`DRINK` « Boissons » or `FOOD` « Nourriture ») and its `Price`. They revise an item in its row (« Modifier »): a revision replaces the whole item, which keeps its `MenuItemId` and its place on the menu. They remove an item (« Retirer ») after confirming. Items are shown in the order they were added, which will be the order of the till. The menu is read through `ShowAnEvent` (`EventView`), which loads the `Event` aggregate and carries its `availableActions`: `ADD_A_MENU_ITEM` on the event, `REVISE_A_MENU_ITEM` and `REMOVE_A_MENU_ITEM` on each item, turned by the API into the links `addAMenuItem`, `reviseAMenuItem` and `removeAMenuItem`. The event is read first, then the item is checked as typed, then against the names already on the menu; every change starts from the menu as it is saved. The screen only checks that the price typed is an amount (« Montant invalide »); everything else is decided by the API ([api.md](api.md)). The menu frozen when the stand opens and items sold out during service come with opening the stand (UC4) and closing it (UC10).

**Who.** The organizer, with a valid organizer session (see Common behaviours).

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

An item sold out during service comes with opening the stand (UC4).

## UC3. Set the cup deposit (`SetTheCupDeposit`)

**What it does.** On these events, a customer takes a reusable cup, pays a deposit for it and gets the deposit back when they return the cup. The deposit is the same for every cup of the event, so the `Event` carries one `CupDeposit` (« Consigne gobelet »), not each `MenuItem`. While the event is an `EventInPreparation`, the organizer sets it from the event page, where it shows under « Carte » (« Consigne gobelet », « Modifier »). Lending cups is optional: a cup deposit of 0 means the stand does not lend cups (`lendsCups()` is false). The amount is typed in euros (« 1 » or « 1,00 »), usually a round one (1 € or 2 €), and kept in cents like every amount. Setting the same amount again counts as a change of the event. The cup deposit is read through `ShowAnEvent` (`EventView`), which carries the action `SET_THE_CUP_DEPOSIT` while the event is in preparation, turned by the API into the link `setTheCupDeposit`; the screen shows « aucune » from `lendsCups` and never compares the amount to 0 itself. The screen only checks that the amount typed is an amount; everything else is decided by the API. The cup deposit is frozen when the stand opens, like the prices (UC4). The number of cups a customer takes is typed by the volunteer on each order, 0 included (UC5); returning cups is UC8.

**Who.** The organizer, with a valid organizer session (see Common behaviours).

```gherkin
Feature: Set the cup deposit

  Rule: The cup deposit can be set only while the event is in preparation

    Example: An event in preparation offers to set its cup deposit
      Given « Fête de l'école » is in preparation
      When the organizer shows « Fête de l'école »
      Then the event offers `SET_THE_CUP_DEPOSIT`
      And its page shows « Modifier » on « Consigne gobelet »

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
