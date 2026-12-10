# Common behaviours

What holds for every organizer screen and every write of the [use cases](README.md), and, where it says so, for the volunteer cash register; a use case comes back to it only where it departs from it. The organizer needs a valid organizer session (see [Organizer login](organizer-login.md)); without one the API refuses the request, and the front forgets the session token and sends the organizer to the login page, then back to where they were. The screen decides no action itself: it shows a button or a form only when the event carries the link of that action (`availableActions`, turned into `_links` by the API, see [api-conventions.md](../api-conventions.md)).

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
        | declare that the stand of « Fête du village » lends cups   |
        | declare that the stand of « Fête du village » lends no cups |
        | declare that the stand of « Fête du village » has no payment terminal |
        | open the stand of « Fête du village »                      |
        | close the stand of « Fête du village »                     |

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
        | the page of « Fête du village », while opening its stand       | the page of « Fête du village »                 |
        | the page of « Fête du village », while closing its stand       | the page of « Fête du village »                 |
        | the report of « Fête du village »                              | the report of « Fête du village »               |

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
        | declares that its stand lends cups   | L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. | the event |
        | declares that its stand lends no cups | L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. | the event |
        | declares that its stand has no payment terminal | L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. | the event |
        | opens its stand                      | L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. | the event |
        | closes its stand                     | L'événement a été modifié entre-temps. Vérifiez-le puis recommencez. | the event |

  Rule: When the server cannot be reached, the organizer or the volunteer is told and keeps what they typed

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
        | declares that the stand of « Fête du village » lends cups |
        | declares that the stand of « Fête du village » lends no cups |
        | declares that the stand of « Fête du village » has no payment terminal |

    Example: The server cannot be reached while opening the stand
      Given the server cannot be reached
      When the organizer confirms opening the stand of « Fête du village »
      Then they read « Impossible de joindre le serveur. Réessayez. »
      And they are still asked « Ouvrir la buvette ? »

    Example: The server cannot be reached while closing the stand
      Given the server cannot be reached
      When the organizer confirms closing the stand of « Fête du village »
      Then they read « Impossible de joindre le serveur. Réessayez. »
      And they are still asked « Clôturer la buvette ? »

    Example: The server cannot be reached while a volunteer enters the cash register
      Given the server cannot be reached
      When a volunteer enters the cash register of « Fête du village » with 4821
      Then they read « Impossible de joindre le serveur. Réessayez. »
      And the code they typed is kept

    Example: The server cannot be reached while a volunteer takes an order
      Given the order of a volunteer holds 1 « Limonade 25 cl »
      And the server cannot be reached
      When the volunteer adds « Crêpe » to the order
      Then they read « Impossible de joindre le serveur. Réessayez. » and « Total : — »
      And the order still holds 1 « Limonade 25 cl » and 1 « Crêpe »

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
        | `START_LENDING_CUPS`, `STOP_LENDING_CUPS`   | the switch of « Consigne gobelet »          |
        | `SET_THE_CUP_DEPOSIT`                       | « Modifier » on « Consigne gobelet »        |
        | `SET_THE_PAYMENT_TERMINAL`                  | the switch of « Paiement par carte bancaire » |
        | `OPEN_THE_STAND`                            | « Ouvrir la buvette »                       |
        | `CLOSE_THE_STAND`                           | « Clôturer la buvette »                     |
        | `SHOW_THE_EVENT_REPORT`                     | « Bilan provisoire »                        |
```
