package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.Quantity
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleLine
import org.jmolecules.ddd.annotation.ValueObject
import java.time.Instant

/** What a customer orders at the counter, priced at the menu of the stand, before payment. Paying it records a sale, never the order itself. */
@ValueObject
@ConsistentCopyVisibility
data class Order private constructor(
    val lines: List<OrderLine>,
    val cups: CupCount,
    val cupDeposit: CupDeposit,
) {
    val cupDepositTotal: Money get() = cupDeposit * cups

    val total: Money get() = lines.fold(cupDepositTotal) { total, line -> total + line.amount }

    val availableActions: Set<StandAction>
        get() = if (isEmpty()) emptySet() else setOf(StandAction.PAY_AN_ORDER_IN_CASH, StandAction.PAY_AN_ORDER_BY_CARD)

    /** Neither an item nor a cup: there is nothing to pay. */
    fun isEmpty(): Boolean = lines.isEmpty() && !cups.isAny()

    /** The sale this order becomes once paid, with the names, prices and cup deposit it was priced at. */
    internal fun paidAs(
        saleId: SaleId,
        eventId: EventId,
        paymentMethod: PaymentMethod,
        paidAt: Instant,
    ): Sale = Sale.of(saleId, eventId, lines.map { it.toSaleLine() }, cups, cupDeposit, paymentMethod, paidAt)

    private fun OrderLine.toSaleLine(): SaleLine = SaleLine(item.name, item.price, quantity)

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
