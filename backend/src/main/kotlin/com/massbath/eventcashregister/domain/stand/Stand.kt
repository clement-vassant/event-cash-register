package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.error.NothingToPay
import com.massbath.eventcashregister.domain.error.StandLendsNoCups
import com.massbath.eventcashregister.domain.error.StandTakesNoCardPayments
import com.massbath.eventcashregister.domain.error.WrongVolunteerAccessCode
import com.massbath.eventcashregister.domain.event.ClosedEvent
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.VolunteerAccessCode
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity
import java.time.Instant

/**
 * The counter of an event, where the volunteers serve and take the money, the organizer among them.
 * One stand per event, known by the id of its event.
 */
@AggregateRoot
sealed interface Stand {
    @get:Identity
    val id: EventId

    val availableActions: Set<StandAction>

    companion object {
        // The stand keeps nothing of its own yet: it is read from its event, whose menu and cup deposit are frozen once open.
        fun of(event: Event): Stand =
            when (event) {
                is EventInPreparation -> StandNotYetOpen(event.id)
                is OpenEvent -> OpenStand(event.id, event.name, event.accessCode, event.menu, event.cupDeposit, event.paymentTerminal)
                is ClosedEvent -> ClosedStand(event.id)
            }
    }
}

/** The stand of an event still in preparation: no volunteer gets in yet. */
@AggregateRoot
@ConsistentCopyVisibility
data class StandNotYetOpen internal constructor(
    @field:Identity override val id: EventId,
) : Stand {
    override val availableActions: Set<StandAction> get() = emptySet()
}

/** The stand during service, with the menu, the cup deposit and the payment terminal frozen when the organizer opened it. */
@AggregateRoot
@ConsistentCopyVisibility
data class OpenStand internal constructor(
    @field:Identity override val id: EventId,
    val eventName: EventName,
    val accessCode: VolunteerAccessCode,
    val menu: Menu,
    val cupDeposit: CupDeposit,
    val paymentTerminal: PaymentTerminal,
) : Stand {
    override val availableActions: Set<StandAction>
        get() = if (lendsCups()) setOf(StandAction.TAKE_AN_ORDER, StandAction.RETURN_CUPS) else setOf(StandAction.TAKE_AN_ORDER)

    /** Lets a volunteer into the cash register if [typedCode] is the volunteer access code. */
    fun letInAVolunteer(typedCode: String) {
        if (!accessCode.isTypedAs(typedCode)) throw WrongVolunteerAccessCode()
    }

    /** Prices an order at the frozen menu and cup deposit of the stand: nothing is recorded, the order stays on the phone. */
    fun takeAnOrder(selection: OrderSelection): Order {
        if (selection.takesCups() && !lendsCups()) throw StandLendsNoCups()
        return Order.of(menu, selection, cupDeposit, paymentTerminal)
    }

    /** Prices the order as [takeAnOrder] does, then records it as a sale of the event paid in cash at [now]. */
    fun payAnOrderInCash(
        saleId: SaleId,
        selection: OrderSelection,
        now: Instant,
    ): PaidSale = pay(saleId, selection, PaymentMethod.CASH, now)

    /** Prices the order as [takeAnOrder] does, then records it as a sale of the event paid by card at [now]. */
    fun payAnOrderByCard(
        saleId: SaleId,
        selection: OrderSelection,
        now: Instant,
    ): PaidSale {
        if (!paymentTerminal.takesCardPayments()) throw StandTakesNoCardPayments()
        return pay(saleId, selection, PaymentMethod.CARD, now)
    }

    /**
     * Cancels [sale], a sale of this stand, at [now]: only an open stand cancels a sale, as only an open stand records one.
     * Cancelling twice cancels once: the volunteer cancels again when the answer of the first cancellation was lost.
     */
    fun cancelASale(
        sale: Sale,
        now: Instant,
    ): CancelledSale =
        when (sale) {
            is PaidSale -> sale.cancel(now)
            is CancelledSale -> sale.cancel(now)
        }

    /** Records the cups a customer brings back as a cup return of the event, refunded at the frozen cup deposit of the stand. */
    fun returnCups(
        cupReturnId: CupReturnId,
        cups: ReturnedCups,
        now: Instant,
    ): CupReturn {
        if (!lendsCups()) throw StandLendsNoCups()
        return CupReturn.of(cupReturnId, id, cups, cupDeposit, now)
    }

    private fun lendsCups(): Boolean = cupDeposit.lendsCups()

    private fun pay(
        saleId: SaleId,
        selection: OrderSelection,
        paymentMethod: PaymentMethod,
        now: Instant,
    ): PaidSale {
        val order = takeAnOrder(selection)
        if (order.isEmpty()) throw NothingToPay()
        return order.paidAs(saleId, id, paymentMethod, now)
    }
}

/** The stand of an event whose stand is closed, for good: no volunteer gets in, nothing is sold or cancelled any more. */
@AggregateRoot
@ConsistentCopyVisibility
data class ClosedStand internal constructor(
    @field:Identity override val id: EventId,
) : Stand {
    override val availableActions: Set<StandAction> get() = emptySet()
}
