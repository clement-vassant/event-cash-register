package com.massbath.eventcashregister.domain.sale

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.event.Quantity
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity
import org.jmolecules.ddd.annotation.ValueObject
import java.time.Instant

/**
 * An order paid at the counter of an event. It keeps the names and prices of the menu and the cup deposit as they
 * were paid, so that a later change of the menu never changes what was taken.
 */
@AggregateRoot
@ConsistentCopyVisibility
data class Sale private constructor(
    @field:Identity val id: SaleId,
    val eventId: EventId,
    val lines: List<SaleLine>,
    val cups: CupCount,
    val cupDeposit: CupDeposit,
    val paymentMethod: PaymentMethod,
    val paidAt: Instant,
) {
    val total: Money get() = lines.fold(cupDeposit * cups) { total, line -> total + line.amount }

    /** The same payment, whenever it was made: the phone pays an order again when the answer of the first payment was lost. */
    fun isSamePaymentAs(other: Sale): Boolean = this == other.copy(paidAt = paidAt)

    companion object {
        internal fun of(
            id: SaleId,
            eventId: EventId,
            lines: List<SaleLine>,
            cups: CupCount,
            cupDeposit: CupDeposit,
            paymentMethod: PaymentMethod,
            paidAt: Instant,
        ): Sale = Sale(id, eventId, lines, cups, cupDeposit, paymentMethod, paidAt)

        fun hydrate(
            id: SaleId,
            eventId: EventId,
            lines: List<SaleLine>,
            cups: CupCount,
            cupDeposit: CupDeposit,
            paymentMethod: PaymentMethod,
            paidAt: Instant,
        ): Sale = Sale(id, eventId, lines, cups, cupDeposit, paymentMethod, paidAt)
    }
}

/** An item of a sale, at the name and price it had on the menu when it was paid. */
@ValueObject
data class SaleLine(
    val name: MenuItemName,
    val price: Price,
    val quantity: Quantity,
) {
    val amount: Money get() = price * quantity
}
