package com.massbath.eventcashregister.domain.sale

import com.massbath.eventcashregister.domain.error.SaleAlreadyRecorded
import com.massbath.eventcashregister.domain.error.SaleCancelled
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
sealed interface Sale {
    @get:Identity
    val id: SaleId
    val eventId: EventId
    val lines: List<SaleLine>
    val cups: CupCount
    val cupDeposit: CupDeposit
    val paymentMethod: PaymentMethod
    val paidAt: Instant
    val total: Money get() = lines.fold(cupDeposit * cups) { total, line -> total + line.amount }

    val availableActions: Set<SaleAction>

    fun isOf(eventId: EventId): Boolean = this.eventId == eventId

    /**
     * Judges [payment], made under the id of this sale already recorded: it is this sale paid again, which answers itself
     * with the time it was first paid at, or it is refused.
     */
    fun replayedBy(payment: PaidSale): PaidSale

    companion object {
        /** The sale as it was stored: cancelled when it holds the time it was cancelled at, paid otherwise. */
        fun hydrate(
            id: SaleId,
            eventId: EventId,
            lines: List<SaleLine>,
            cups: CupCount,
            cupDeposit: CupDeposit,
            paymentMethod: PaymentMethod,
            paidAt: Instant,
            cancelledAt: Instant?,
        ): Sale {
            val paid = PaidSale.of(id, eventId, lines, cups, cupDeposit, paymentMethod, paidAt)
            return if (cancelledAt == null) paid else CancelledSale.of(paid, cancelledAt)
        }
    }
}

@AggregateRoot
@ConsistentCopyVisibility
data class PaidSale private constructor(
    @field:Identity override val id: SaleId,
    override val eventId: EventId,
    override val lines: List<SaleLine>,
    override val cups: CupCount,
    override val cupDeposit: CupDeposit,
    override val paymentMethod: PaymentMethod,
    override val paidAt: Instant,
) : Sale {
    override val availableActions: Set<SaleAction> get() = setOf(SaleAction.CANCEL_A_SALE)

    internal fun cancel(now: Instant): CancelledSale = CancelledSale.of(this, now)

    override fun replayedBy(payment: PaidSale): PaidSale = if (isSamePaymentAs(payment)) this else throw SaleAlreadyRecorded()

    // Whenever it was made: the phone pays an order again when the answer of the first payment was lost.
    private fun isSamePaymentAs(other: PaidSale): Boolean = this == other.copy(paidAt = paidAt)

    companion object {
        internal fun of(
            id: SaleId,
            eventId: EventId,
            lines: List<SaleLine>,
            cups: CupCount,
            cupDeposit: CupDeposit,
            paymentMethod: PaymentMethod,
            paidAt: Instant,
        ): PaidSale = PaidSale(id, eventId, lines, cups, cupDeposit, paymentMethod, paidAt)
    }
}

/**
 * A sale recorded by mistake, or whose customer changed their mind: it stays recorded with everything it held, and counts in no total.
 * It holds what the paid sale held rather than the paid sale itself: an aggregate root does not hold another one.
 */
@AggregateRoot
@ConsistentCopyVisibility
data class CancelledSale private constructor(
    @field:Identity override val id: SaleId,
    override val eventId: EventId,
    override val lines: List<SaleLine>,
    override val cups: CupCount,
    override val cupDeposit: CupDeposit,
    override val paymentMethod: PaymentMethod,
    override val paidAt: Instant,
    val cancelledAt: Instant,
) : Sale {
    override val availableActions: Set<SaleAction> get() = emptySet()

    internal fun cancel(now: Instant): CancelledSale = this

    // Even the very same order: the id of a cancelled sale is never used again, its order is paid under a new one.
    override fun replayedBy(payment: PaidSale): Nothing = throw SaleCancelled()

    companion object {
        internal fun of(
            sale: PaidSale,
            cancelledAt: Instant,
        ): CancelledSale =
            CancelledSale(sale.id, sale.eventId, sale.lines, sale.cups, sale.cupDeposit, sale.paymentMethod, sale.paidAt, cancelledAt)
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

    fun isOf(item: MenuItemName): Boolean = name == item
}

/**
 * Cancelling twice cancels once: the volunteer cancels again when the answer of the first cancellation was lost.
 * Internal: only an open stand cancels a sale (OpenStand.cancelASale).
 */
internal fun Sale.cancel(now: Instant): CancelledSale =
    when (this) {
        is PaidSale -> cancel(now)
        is CancelledSale -> cancel(now)
    }
