# UC5. Enter the cash register (`EnterTheCashRegister`, `ShowTheCashRegister`)

**What it does.** A volunteer who scanned the QR code of an open stand lands on « Caisse bénévoles », which shows nothing of the event, only the « Code d'accès » field and « Entrer ». They type the volunteer access code of the event, and enter its cash register on their phone: the page shows the name of the event and, under « Carte », its menu in its order, each item with its name and price. The cash register shows neither the volunteer access code nor the cash float. Taking an order there, with the cup deposit of the stand, is [UC6. Take an order](take-an-order.md).

`EnterTheCashRegister` reads the stand of the event (`Stand`) through `StandRepository.getOpen`, which refuses an unknown event (`EventNotFound`), a `StandNotYetOpen`, the stand of an `EventInPreparation` (`EventNotOpen`), and a `ClosedStand`, the stand of a `ClosedEvent` (`StandClosed`, « La caisse est fermée. », see [Close the stand](close-the-stand.md)), before looking at the code. It then asks the `OpenStand` to let the volunteer in (`letInAVolunteer`): the typed code stays a string, compared to the `VolunteerAccessCode` as typed (`isTypedAs`, in constant time), so a malformed code is a wrong code (`WrongVolunteerAccessCode`), never `InvalidVolunteerAccessCode`. The stand only tells a right code from a wrong one: the limit on wrong codes is not a rule of the stand but a guard in front of the entry, in the infrastructure. That guard counts the wrong codes typed for the event within a minute, on each phone (an id the phone draws once, keeps, and sends with each code) and from all phones together; once too many were typed, it refuses the entry before the stand is asked, even with the right code (`TOO_MANY_WRONG_ACCESS_CODES`), and the tries all come back at once, a minute at most after the refusal. The right code opens a volunteer session (`VolunteerSessions`) for that event only, for 12 hours: the volunteer comes back to the cash register on that phone without typing the code again, even after closing the tab. Entering changes neither the stand nor the event: nothing is saved, so it never clashes with the organizer working at the same time.

`ShowTheCashRegister` reads the cash register (`CashRegisterView`: the name of the event and its menu, plus its cup deposit, used by [Take an order](take-an-order.md)) for a volunteer session of that event. It loads the stand through the same `StandRepository.getOpen`, as the cash register exists only while the stand is open: once the stand is closed, a volunteer still in it reads « La caisse est fermée. » instead of the menu, and their session, which is not revoked, opens nothing any more ([Close the stand](close-the-stand.md)); the cash register is what the volunteer sees of the `OpenStand`, not an aggregate of its own, and carries its `availableActions` (`TAKE_AN_ORDER`, and `RETURN_CUPS` at a stand that lends cups, see [Return cups](return-cups.md)).

**Who.** A volunteer, on their phone, with no organizer session. The organizer types the code like a volunteer: their session does not open the cash register, and a volunteer session opens no organizer screen.

```gherkin
Feature: Enter the cash register
  A volunteer who scanned the QR code of an open stand types the volunteer access code
  and enters its cash register on their phone, for 12 hours.

  Rule: The volunteer access code of the event opens its cash register

    Example: The right code opens the cash register
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      When a volunteer enters its cash register with 4821
      Then they are in the cash register of « Fête du village »

    Example: A code that starts with a zero
      Given the stand of « Fête du village » is open, with the volunteer access code 0482
      When a volunteer enters its cash register with 0482
      Then they are in the cash register of « Fête du village »

  Rule: The cash register shows the name of the event and its menu

    Example: The menu comes in its order, with its prices
      Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
      When a volunteer enters its cash register with its access code
      Then they read « Fête du village »
      And « Limonade 25 cl » at « 2,00 € », then « Crêpe » at « 2,50 € »

    Example: The cash register keeps the organizer's figures to the organizer
      Given the stand of « Fête du village » is open, with the volunteer access code 4821 and a cash float of 150,00 €
      When a volunteer enters its cash register with 4821
      Then they read neither 4821 nor « 150,00 € »

  Rule: Any other code is refused

    Example: A wrong code
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      When a volunteer enters its cash register with 1234
      Then the entry is refused as a wrong code (`WrongVolunteerAccessCode`)
      And they read « Code incorrect. »

    Example: A malformed code is a wrong code
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      When a volunteer enters its cash register with 482
      Then the entry is refused as a wrong code (`WrongVolunteerAccessCode`)

    Example: The code of another open stand
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      And the stand of « Kermesse » is open, with the volunteer access code 7310
      When a volunteer enters the cash register of « Fête du village » with 7310
      Then the entry is refused as a wrong code (`WrongVolunteerAccessCode`)

  Rule: Only an open stand lets volunteers in

    Example: The event is still in preparation
      Given « Fête du village » is in preparation, with the volunteer access code 4821
      When a volunteer enters its cash register with 4821
      Then the entry is refused as the stand is not open (`EventNotOpen`)
      And they read « La buvette n'est pas encore ouverte. »

    Example: The event does not exist
      Given a link to the cash register of an event that does not exist
      When a volunteer enters it with 4821
      Then the entry is refused as not found (`EventNotFound`)
      And they read « Cette caisse n'existe pas. »

  Rule: A phone gets 5 wrong codes a minute: after them it is refused until that minute ends, a minute at most

    Example: The right code is refused on a phone after 5 wrong ones
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      And 5 wrong codes were typed for it on Léa's phone within the last minute
      When Léa enters its cash register with 4821 on their phone
      Then the entry is refused as too many wrong codes (`TOO_MANY_WRONG_ACCESS_CODES`)
      And they read « Trop d'essais. Réessayez dans une minute. »

    Example: Another phone still enters
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      And 5 wrong codes were typed for it on Léa's phone within the last minute
      When Tom enters its cash register with 4821 on their phone
      Then they are in the cash register of « Fête du village »

    Example: A minute after its first try, the right code opens the cash register again
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      And 5 wrong codes were typed for it on Léa's phone, the first one a minute ago, its first try
      When Léa enters its cash register with 4821 on their phone
      Then they are in the cash register of « Fête du village »

  Rule: A stand gets 30 wrong codes a minute from all phones together: after them it lets no new volunteer in until that minute ends, a minute at most

    Example: The right code is refused on every phone after 30 wrong ones
      Given the stand of « Fête du village » is open, with the volunteer access code 4821
      And 30 wrong codes were typed for it from several phones within the last minute
      When Tom enters its cash register with 4821 on their phone
      Then the entry is refused as too many wrong codes (`TOO_MANY_WRONG_ACCESS_CODES`)

    Example: A volunteer already in keeps working
      Given a volunteer is in the cash register of « Fête du village »
      And 30 wrong codes were typed for it within the last minute
      When they come back to its cash register
      Then they are in the cash register of « Fête du village »

  Rule: Several volunteers are in the same cash register at once

    Example: A second phone enters
      Given a volunteer is in the cash register of « Fête du village »
      When another volunteer enters it with its access code
      Then both are in the cash register of « Fête du village »

  Rule: A volunteer stays in the cash register of that event only, for 12 hours

    Example: A volunteer comes back without typing the code
      Given a volunteer entered the cash register of « Fête du village » an hour ago
      When they come back to its cash register
      Then they are in the cash register of « Fête du village »

    Example: The session of one stand does not open another
      Given a volunteer is in the cash register of « Fête du village »
      And the stand of « Kermesse » is open
      When they follow the link of the cash register of « Kermesse »
      Then they are asked for the volunteer access code

    Example: The session expired
      Given a volunteer entered the cash register of « Fête du village » more than 12 hours ago
      When they come back to its cash register
      Then they read « Votre accès a expiré, saisissez à nouveau le code. »

    Scenario Outline: A session that does not open the cash register
      Given a session that is <flaw>
      When it asks for the cash register of « Fête du village »
      Then the cash register is not shown

      Examples:
        | flaw                                 |
        | expired                              |
        | tampered with                        |
        | signed by someone else               |
        | without an expiry                    |
        | a volunteer session for « Kermesse » |
        | an organizer session                 |

  Rule: A volunteer session opens no organizer screen

    Example: A volunteer session asks for an event of the organizer
      Given a volunteer is in the cash register of « Fête du village »
      When their session asks for the page of « Fête du village » as the organizer
      Then it is refused
```

When the server cannot be reached, the volunteer is told and keeps the code they typed: see [Common behaviours](common-behaviours.md).
