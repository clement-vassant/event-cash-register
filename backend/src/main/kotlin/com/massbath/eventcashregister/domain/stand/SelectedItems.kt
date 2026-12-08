package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.Quantity
import org.jmolecules.ddd.annotation.ValueObject

/** The items of the menu picked for a customer, each with its quantity; an item not picked has no entry. */
@ValueObject
@JvmInline
value class SelectedItems private constructor(
    private val quantities: Map<MenuItemId, Quantity>,
) {
    // The lines follow the menu, whatever the order the items were picked in.
    internal fun linesAt(menu: Menu): List<OrderLine> {
        val picked =
            quantities
                .map { (id, quantity) -> OrderLine(id, menu.itemFor(id), quantity) }
                .associateBy { it.menuItemId }
        return menu.items.keys.mapNotNull(picked::get)
    }

    companion object {
        fun create(quantities: Map<MenuItemId, Int>): SelectedItems =
            SelectedItems(quantities.mapValues { (_, quantity) -> Quantity.create(quantity) })
    }
}
