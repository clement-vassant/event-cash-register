package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.Quantity
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.PaymentMethod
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
    private val paymentTerminal: PaymentTerminal,
) {
    val cupDepositTotal: Money get() = cupDeposit * cups

    val total: Money get() = lines.fold(cupDepositTotal) { total, line -> total + line.amount }

    val availableActions: Set<StandAction>
        get() =
            when {
                isEmpty() -> emptySet()
                paymentTerminal.takesCardPayments() -> setOf(StandAction.PAY_AN_ORDER_IN_CASH, StandAction.PAY_AN_ORDER_BY_CARD)
                else -> setOf(StandAction.PAY_AN_ORDER_IN_CASH)
            }

    /** Neither an item nor a cup: there is nothing to pay. */
    fun isEmpty(): Boolean = lines.isEmpty() && !cups.isAny()

    /** The sale this order becomes once paid, with the names, prices and cup deposit it was priced at. */
    internal fun paidAs(
        saleId: SaleId,
        eventId: EventId,
        paymentMethod: PaymentMethod,
        paidAt: Instant,
    ): PaidSale = PaidSale.of(saleId, eventId, lines.map { it.toSaleLine() }, cups, cupDeposit, paymentMethod, paidAt)

    private fun OrderLine.toSaleLine(): SaleLine = SaleLine(item.name, item.price, quantity)

    companion object {
        internal fun of(
            menu: Menu,
            selection: OrderSelection,
            cupDeposit: CupDeposit,
            paymentTerminal: PaymentTerminal,
        ): Order = Order(selection.linesAt(menu), selection.cups, cupDeposit, paymentTerminal)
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
