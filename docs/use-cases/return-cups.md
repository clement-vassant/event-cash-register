# UC9. Return cups (`ReturnCups`)

**What it does.** At the counter, a customer brings back one or more reusable cups, and a volunteer in the cash register refunds their cup deposit. Below the cups of the order, the cash register of a stand that lends cups shows « Gobelets rendus », « 1,00 € par gobelet » and the number of cups, 0 until the volunteer counts one with « + », never typing a figure (« − » from 1 cup). « Rembourser la consigne », offered from 1 cup, asks in a dialog « Rembourser la consigne de 2 gobelets ? » (« Rembourser la consigne de 1 gobelet ? » for a single cup), with « 1,00 € par gobelet » but no amount, and records the cup return on « Rembourser »; « Annuler », or closing the dialog, records nothing and keeps the returned cups as counted. A cup return recorded by mistake cannot be cancelled yet, hence the question. The API computes the refund, the number of cups at the cup deposit frozen when the stand opened, and records the cup return for the event, with its number of cups, the cup deposit refunded for each and the time it was recorded at, read on the clock of the server, which no screen shows yet. A cup return has no number and no screen lists the cup returns. The app does not drive the cash box: the volunteer then reads what to give back, « 2 gobelets rendus. Rendez 2,00 € au client. » (« 1 gobelet rendu. Rendez 1,00 € au client. » for a single cup), until they next change the order or the returned cups, or reload the page (cancelling the sale just recorded brings its order back, which changes the order too); having the order in progress paid as it is leaves it next to « Vente enregistrée ». The returned cups start again at 0 for the next customer. The refund is always in cash, even for cups whose deposit was paid by card: a cup is tied to no sale, so the app cannot tell how its deposit was paid. With the sales paid in cash, the cup returns tell what the cash box should hold at the end of the event, and how many cups never came back.

Returned cups are refunded apart from the order: the order in progress keeps its items, its cups and its total, and a customer who brings cups back and orders again is refunded, then pays. The stand does not check the returned cups against the cups it lent: the volunteer has the cups in hand, and more cups can come back than the sales hold (a sale cancelled, a sale never recorded); the difference shows at the end of the event. Returning cups is an action of the open stand (`RETURN_CUPS`), offered only by a stand that lends cups (`lendsCups()`), with its link (`returnCups`) on the cash register: the screen shows « Gobelets rendus » only when that link is there. The number of returned cups (`ReturnedCups`) is 1 or more: anything below is refused before the stand is read (`NoCupsToReturn`). `ReturnCups` reads the stand through `StandRepository.getOpen`, asks the `OpenStand` to return the cups (`returnCups`), which refuses at a stand that lends no cups (`StandLendsNoCups`) and otherwise gives the `CupReturn` of the event, an aggregate of its own, tied to no sale, looks for the cup return already recorded under that id (`CupReturnRepository.find`), asks it whether this one is that cup return again (`CupReturn.replayedBy`: the recorded cup return, or a refusal), then saves the `CupReturn` through `CupReturnRepository.save`, which only records it. The stand and the event do not change, so two phones never clash. Once the stand is closed, a cup return is refused as the stand is closed (`StandClosed`) and the volunteer reads « La caisse est fermée. », the returned cups they counted forgotten (see [Close the stand](close-the-stand.md)); the report of the event tells the cups returned, the cup deposits refunded and the cups not returned.

The phone draws the id of each cup return (`CupReturnId`) before it asks for the refund: refunding the same returned cups again under the same id, when the answer was lost, records one cup return, which keeps the time it was first recorded at; another number of cups under an id already recorded is refused (`CupReturnAlreadyRecorded`). When the refund gets no answer, the dialog reads « Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez. » above the question, which stays: « Rembourser » tries again under the same id. A volunteer who declines then still reads it under « Gobelets rendus », with the returned cups as counted, until the returned cups change: the cup return may be recorded though nothing was given back. Returned cups changed after a refund that got no answer are refunded as a new cup return, under a new id. The returned cups stay on the phone, kept through a reload like the order in progress. Should the API still refuse a cup return the screen never sends on its own (`NoCupsToReturn`, `StandLendsNoCups`, `CupReturnAlreadyRecorded`: returned cups kept on the phone that no longer hold, from two tabs of the same phone for instance), the dialog closes, the returned cups start again at 0 and the volunteer reads « Ce retour n'a pas été enregistré : recomptez les gobelets. » until they count a cup again.

**Who.** A volunteer in the cash register of the event, on their phone.

```gherkin
Feature: Return cups
  At the counter, a customer brings back the reusable cups they paid a deposit
  for. The volunteer counts them and refunds their cup deposit in cash: the cup
  return is recorded for the event, and the volunteer reads what to give back.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And the cup deposit of « Fête du village » is 1,00 €
    And a volunteer is in its cash register

  Rule: Refunding returned cups records a cup return, at the cup deposit of the stand

    Example: Two cups come back
      Given the returned cups are at 2
      When the volunteer refunds the returned cups
      Then a cup return of 2 cups at 1,00 €, for 2,00 €, is recorded for « Fête du village »

    Example: The cup return keeps the time it was recorded at
      When the volunteer refunds 1 returned cup on 13/06/2027 at 18:05
      Then the cup return is recorded on 13/06/2027 at 18:05

  Rule: A cup return is recorded only once the volunteer confirms

    Scenario Outline: The volunteer is asked before the cup return is recorded
      Given the returned cups are at <cups>
      When the volunteer starts refunding the returned cups
      Then they read « <question> »
      And no cup return is recorded

      Examples:
        | cups | question                               |
        | 1    | Rembourser la consigne de 1 gobelet ?  |
        | 2    | Rembourser la consigne de 2 gobelets ? |

    Example: Not refunding after all
      Given the volunteer is asked « Rembourser la consigne de 2 gobelets ? »
      When they decline the refund
      Then no cup return is recorded
      And the returned cups are still at 2

  Rule: Returned cups are refunded in cash, however their deposit was paid

    Example: Cups paid by card are refunded in cash
      Given an order of 2 « Limonade 25 cl » and 2 cups was paid by card
      When the volunteer refunds 2 returned cups
      Then they read « 2 gobelets rendus. Rendez 2,00 € au client. »
      And the sale of 6,00 € is still recorded as paid by card

  Rule: Once the cup return is recorded, the volunteer reads what to give back

    Scenario Outline: What to give back is the cup deposit of each returned cup
      When the volunteer refunds <cups>
      Then they read « <message> »

      Examples:
        | cups            | message                                     |
        | 1 returned cup  | 1 gobelet rendu. Rendez 1,00 € au client.   |
        | 3 returned cups | 3 gobelets rendus. Rendez 3,00 € au client. |

    Scenario Outline: The reminder goes away with the next customer
      Given the volunteer just read « 2 gobelets rendus. Rendez 2,00 € au client. »
      When they <change>
      Then they no longer read « 2 gobelets rendus. Rendez 2,00 € au client. »

      Examples:
        | change                     |
        | add « Crêpe » to the order |
        | set the returned cups to 1 |

    Example: The order in progress is paid as it is
      Given the order holds 2 « Limonade 25 cl »
      And the volunteer just read « 2 gobelets rendus. Rendez 2,00 € au client. »
      When they have the order paid in cash
      Then they still read « 2 gobelets rendus. Rendez 2,00 € au client. » next to « Vente enregistrée »

  Rule: Once refunded, the returned cups start again at 0

    Example: Right after a cup return
      Given the returned cups are at 2
      When the volunteer refunds the returned cups
      Then the returned cups are at 0

  Rule: A cup return counts at least 1 cup

    Example: Nothing to refund until a cup is counted
      Given the returned cups are at 1
      When the volunteer sets the returned cups to 0
      Then they do not read « Rembourser la consigne »

    Scenario Outline: A cup return below 1 cup is refused
      When <cups> returned cups are refunded for « Fête du village »
      Then the cup return is refused as there are no cups to return (`NoCupsToReturn`)
      And no cup return is recorded

      Examples:
        | cups |
        | 0    |
        | -1   |

  Rule: Only a stand that lends cups refunds returned cups

    Example: A stand that lends cups offers to return cups
      When the volunteer comes back to the cash register
      Then the cash register offers `RETURN_CUPS`
      And they read « Gobelets rendus »

    Example: A stand that lends no cups does not show returned cups
      Given the stand of « Tournoi de pétanque » is open with « Crêpe » at 2,50 € and lends no cups
      And a volunteer is in its cash register
      When the volunteer comes back to the cash register
      Then they read neither « Gobelets rendus » nor « Rembourser la consigne »

    Example: Returned cups sent anyway are refused
      Given the stand of « Tournoi de pétanque » is open with « Crêpe » at 2,50 € and lends no cups
      When 1 returned cup is refunded for « Tournoi de pétanque »
      Then the cup return is refused as the stand lends no cups (`StandLendsNoCups`)
      And no cup return is recorded

  Rule: Returned cups are not checked against the cups the stand lent

    Example: More cups come back than the sales hold
      Given the sales of « Fête du village » hold 2 cups in all
      When the volunteer refunds 3 returned cups
      Then a cup return of 3 cups, for 3,00 €, is recorded for « Fête du village »

  Rule: Returned cups are refunded apart from the order in progress

    Example: A customer brings a cup back in the middle of an order
      Given the order holds 2 « Limonade 25 cl » and 2 cups
      When the volunteer refunds 1 returned cup
      Then the order still holds 2 « Limonade 25 cl » and 2 cups
      And they read « Total : 6,00 € »

  Rule: Refunding the same returned cups twice records one cup return

    Example: The answer was lost after the cup return was recorded
      Given 2 returned cups were refunded
      And their cup return was recorded but the answer never reached the phone
      When the volunteer refunds the returned cups again
      Then only one cup return of 2 cups is recorded for « Fête du village »
      And it keeps the time it was first recorded at

    Example: The phone is reloaded before the answer
      Given 2 returned cups were refunded
      And their cup return was recorded but the phone was reloaded before the answer
      When the volunteer refunds the returned cups again
      Then only one cup return of 2 cups is recorded for « Fête du village »

    Example: A cup return already recorded is not replaced by another number of cups
      Given a cup return of 2 cups was recorded for « Fête du village »
      When 3 returned cups are refunded as that same cup return
      Then the cup return is refused as already recorded (`CupReturnAlreadyRecorded`)
      And the cup return still holds 2 cups

    Example: Returned cups changed after a refund that got no answer make a new cup return
      Given 2 returned cups were refunded
      And their cup return was recorded but the answer never reached the phone
      And the volunteer then set the returned cups to 3
      When they refund the returned cups
      Then « Fête du village » has a cup return of 2 cups and a cup return of 3 cups

    Example: The server cannot be reached while refunding
      Given the returned cups are at 2
      And the server cannot be reached
      When the volunteer refunds the returned cups
      Then they read « Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez. »
      And they are still asked « Rembourser la consigne de 2 gobelets ? »

    Example: Declining once the server could not be reached
      Given the volunteer read « Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez. » while refunding 2 returned cups
      When they decline the refund
      Then they still read « Impossible de joindre le serveur. Le retour n'est peut-être pas enregistré : réessayez. »
      And the returned cups are still at 2

  Rule: The returned cups survive a reload of the page

    Example: The page reloads while cups are counted
      Given the returned cups are at 2
      When the volunteer comes back to the cash register
      Then the returned cups are still at 2

  Rule: Several phones refund returned cups at once

    Example: Léa and Tom refund at the same time
      Given Léa's returned cups are at 2
      And Tom's returned cups are at 1
      When both refund their returned cups at the same time
      Then « Fête du village » has a cup return of 2 cups and a cup return of 1 cup
```

When the session of the volunteer expired, they enter the cash register again: see [Take an order](take-an-order.md).
