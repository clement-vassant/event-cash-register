package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.money.Money

/** A village fair menu, as reloaded from the database (no validation). */
object MenuFixtures {
    fun menuItem(
        name: String,
        category: Category = Category.DRINK,
        priceCents: Long = 200,
    ): MenuItem = MenuItem(MenuItemName.hydrate(name), category, Price.hydrate(Money.ofCents(priceCents)))

    val coffee = menuItem("Coffee", Category.DRINK, priceCents = 150)
    val lemonade = menuItem("Lemonade 25 cl", Category.DRINK, priceCents = 200)
    val cola = menuItem("Cola 33 cl", Category.DRINK, priceCents = 250)
    val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 300)

    // Items in order of addition: the order of the pairs is the order of the menu.
    fun menuOf(vararg items: Pair<MenuItemId, MenuItem>): Menu = Menu.hydrate(linkedMapOf(*items))
}

// A change made by someone else in a test: the item is already valid, so it goes in as it is.
fun EventInPreparation.addAMenuItem(
    id: MenuItemId,
    item: MenuItem,
): Either<MenuError, EventInPreparation> = addAMenuItem(id, item.name.value, item.category, item.price.amount)
