package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.money.Money

/** A village fair menu, as reloaded from the database (no validation). */
object MenuFixtures {
    fun menuItem(
        name: String,
        category: Category = Category.DRINK,
        priceCents: Long = 200,
        servedInCup: Boolean = false,
    ): MenuItem = MenuItem(MenuItemName.hydrate(name), category, Price.hydrate(Money.ofCents(priceCents)), servedInCup)

    val coffee = menuItem("Coffee", Category.DRINK, priceCents = 150, servedInCup = false)
    val lemonade = menuItem("Lemonade 25 cl", Category.DRINK, priceCents = 200, servedInCup = true)
    val cola = menuItem("Cola 33 cl", Category.DRINK, priceCents = 250, servedInCup = true)
    val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 300, servedInCup = false)

    // Items in order of addition: the order of the pairs is the order of the menu.
    fun menuOf(vararg items: Pair<MenuItemId, MenuItem>): Menu = Menu.hydrate(linkedMapOf(*items))
}
