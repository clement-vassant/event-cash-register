package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

/** What a customer orders at the counter, priced at the menu of the stand, before payment. It is never recorded. */
@ValueObject
@ConsistentCopyVisibility
data class Order private constructor(
    val lines: List<OrderLine>,
    val cups: CupCount,
    val cupDeposit: CupDeposit,
) {
    val cupDepositTotal: Money get() = cupDeposit * cups

    val total: Money get() = lines.fold(cupDepositTotal) { total, line -> total + line.amount }

    companion object {
        // The lines follow the menu, whatever the order the items were added in.
        internal fun of(
            menu: Menu,
            quantities: Map<MenuItemId, Int>,
            cups: CupCount,
            cupDeposit: CupDeposit,
        ): Order {
            val ordered =
                quantities
                    .map { (id, quantity) -> OrderLine(id, menu.itemFor(id), Quantity.create(quantity)) }
                    .associateBy { it.menuItemId }
            return Order(menu.items.keys.mapNotNull(ordered::get), cups, cupDeposit)
        }
    }
}

@ValueObject
@ConsistentCopyVisibility
data class OrderLine internal constructor(
    val menuItemId: MenuItemId,
    val item: MenuItem,
    val quantity: Quantity,
) {
    val amount: Money get() = item.price * quantity
}
