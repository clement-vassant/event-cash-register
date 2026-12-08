package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.jmolecules.ddd.annotation.ValueObject

/** What the volunteer picks for a customer at the counter, before it is priced: items of the menu, and the cups taken. */
@ValueObject
@ConsistentCopyVisibility
data class OrderSelection private constructor(
    private val items: SelectedItems,
    internal val cups: CupCount,
) {
    fun takesCups(): Boolean = cups.isAny()

    internal fun linesAt(menu: Menu): List<OrderLine> = items.linesAt(menu)

    companion object {
        fun create(
            quantities: Map<MenuItemId, Int>,
            cups: Int,
        ): OrderSelection {
            val cupCount = CupCount.create(cups)
            return OrderSelection(SelectedItems.create(quantities), cupCount)
        }
    }
}
