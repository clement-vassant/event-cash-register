# UC6. Take an order (`TakeAnOrder`)

**What it does.** At the counter, a volunteer in the cash register composes a customer's order from the menu: each item has « − », its quantity and « + », and the volunteer sets the number of cups the customer takes the same way, never typing a figure. After each change, the cash register shows the lines of the order in the order of the menu, each with its amount, the cups at the cup deposit, and « Total : … » as computed by the API. « Vider la commande », once confirmed, starts over for the next customer. Taking an order neither pays nor records it: the volunteer then has it paid, see [Pay an order](pay-an-order.md).

The order in progress stays on the phone, kept through a reload. `TakeAnOrder` is not a write: it reads the stand through `StandRepository.getOpen` (an order exists only while the stand is open: once it is closed, the order is refused as the stand is closed, `StandClosed`, and the volunteer reads « La caisse est fermée. », see [Close the stand](close-the-stand.md)) and asks the `OpenStand` to take the order (`takeAnOrder`), at the menu and cup deposit frozen when the stand opened, which returns an `Order`, a value object with its `OrderLine`s (`MenuItem` and `Quantity`, 1 or more), its `CupCount` (0 or more, 0 by default), its cup deposit total and its total. Nothing is saved, so it never clashes with another phone. An item that is not on the menu of the event is refused (`MenuItemNotFound`); cups on a stand that lends none are refused (`StandLendsNoCups`). The cash register (`CashRegisterView`) also tells whether the stand lends cups and shows « Consigne gobelet : 1,00 € ». Cups a customer brings back are not part of the order: below the cups of the order, a stand that lends cups shows « Gobelets rendus », refunded apart from the order in progress (see [Return cups](return-cups.md)).

**Who.** A volunteer in the cash register of the event, on their phone. Each phone composes its own order.

```gherkin
Feature: Take an order
  At the counter, a volunteer in the cash register composes a customer's order
  from the menu, sets how many cups the customer takes, and reads the total.
  Taking an order neither pays nor records it: paying it is another use case.

  Background:
    Given the stand of « Fête du village » is open with « Limonade 25 cl » at 2,00 €, then « Crêpe » at 2,50 €
    And a volunteer is in its cash register

  Rule: An order is made of items of the menu, each with its quantity

    Example: Adding an item already in the order makes 2
      Given the order holds 1 « Limonade 25 cl »
      When the volunteer adds « Limonade 25 cl » to the order
      Then the order holds 2 « Limonade 25 cl », for « 4,00 € »

    Example: Taking off the last one of an item removes its line
      Given the order holds 1 « Limonade 25 cl » and 1 « Crêpe »
      When the volunteer takes one « Crêpe » off the order
      Then the order holds only 1 « Limonade 25 cl »

    Example: Lines come in the order of the menu
      Given the order holds 1 « Crêpe »
      When the volunteer adds « Limonade 25 cl » to the order
      Then they read « Limonade 25 cl », then « Crêpe »

    Example: An item that is not on this menu is refused
      Given « Kermesse » has « Barbe à papa » on its menu
      When an order of 1 « Barbe à papa » is priced for « Fête du village »
      Then the order is refused as the item is not on the menu (`MenuItemNotFound`)

  Rule: The total is the items at their menu price plus the cups at the cup deposit

    Background:
      Given the cup deposit of « Fête du village » is 1,00 €

    Example: Items and cups
      Given the order holds 2 « Limonade 25 cl » and 1 « Crêpe »
      When the volunteer sets the cups of the order to 2
      Then they read « Total : 8,50 € »

    Example: A customer who already has their cup pays no deposit
      Given the order holds 2 « Limonade 25 cl » and 2 cups
      When the volunteer sets the cups of the order to 0
      Then they read « Total : 4,00 € »

    Example: Cups without any item
      Given the order is empty
      When the volunteer sets the cups of the order to 1
      Then they read « Total : 1,00 € »

    Example: An empty order
      Given the order holds 1 « Crêpe »
      When the volunteer takes one « Crêpe » off the order
      Then they read « Commande vide »
      And they read « Total : 0,00 € »

  Rule: The volunteer sets the number of cups, 0 unless they change it

    Example: A new order takes no cups
      Given the cup deposit of « Fête du village » is 1,00 €
      When the volunteer adds « Limonade 25 cl » to a new order
      Then the order has 0 cups

  Rule: A stand that lends no cups takes none in an order

    Example: Cups do not show
      Given the stand of « Fête du village » lends no cups
      When the volunteer adds « Limonade 25 cl » to the order
      Then they read neither « Gobelets » nor « Consigne gobelet »

    Example: Cups are refused
      Given the stand of « Fête du village » lends no cups
      When an order of 1 « Limonade 25 cl » with 1 cup is priced
      Then the order is refused as the stand lends no cups (`StandLendsNoCups`)

  Rule: An item counts at least 1, and cups at least 0

    Example: An item at 0 is refused
      When an order of 0 « Limonade 25 cl » is priced
      Then the order is refused as a wrong quantity (`InvalidQuantity`)

    Example: A negative number of cups is refused
      Given the cup deposit of « Fête du village » is 1,00 €
      When an order of 1 « Limonade 25 cl » with -1 cups is priced
      Then the order is refused as a wrong cup count (`InvalidCupCount`)

  Rule: Clearing the order, once confirmed, starts over for the next customer

    Example: Clearing an order once confirmed
      Given the order holds 2 « Limonade 25 cl » and 2 cups
      When the volunteer clears the order and confirms
      Then they read « Commande vide »
      And the order has 0 cups

    Example: Changing their mind keeps the order
      Given the order holds 2 « Limonade 25 cl » and 2 cups
      When the volunteer clears the order but cancels
      Then the order still holds 2 « Limonade 25 cl » and 2 cups

  Rule: Each phone composes its own order

    Example: Two volunteers take two orders at once
      Given Léa's order holds 2 « Limonade 25 cl »
      When Tom adds « Crêpe » to their order
      Then Tom's order holds only 1 « Crêpe »
      And Léa's order still holds 2 « Limonade 25 cl »

  Rule: The order survives a reload of the page

    Example: The page reloads during an order
      Given the order holds 2 « Limonade 25 cl »
      When the volunteer comes back to the cash register
      Then the order still holds 2 « Limonade 25 cl »

  Rule: A kept order the cash register no longer takes is emptied

    Example: A kept item is no longer on the menu
      Given the phone kept an order of 1 « Barbe à papa », an item that is not on the menu of « Fête du village »
      When the volunteer comes back to the cash register
      Then they read « Cette commande n'était plus valable : elle a été vidée. »
      And they read « Commande vide »

  Rule: A volunteer whose access expired during an order gets it back once in again

    Example: The session expires during an order
      Given the order holds 2 « Limonade 25 cl »
      And the session of the volunteer expired
      When the volunteer enters the cash register again with its access code
      Then the order still holds 2 « Limonade 25 cl »

  Rule: The cash register shows the cup deposit of a stand that lends cups

    Example: The cup deposit next to the menu
      Given the cup deposit of « Fête du village » is 1,00 €
      When the volunteer comes back to the cash register
      Then they read « Consigne gobelet : 1,00 € »
```

When the server cannot be reached, the volunteer is told and keeps their order: see [Common behaviours](common-behaviours.md).
