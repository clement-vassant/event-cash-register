package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.error.NothingToPay
import com.massbath.eventcashregister.domain.error.StandLendsNoCups
import com.massbath.eventcashregister.domain.error.TooManyWrongAccessCodes
import com.massbath.eventcashregister.domain.error.WrongVolunteerAccessCode
import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.VolunteerAccessCode
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity
import java.time.Duration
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
                is OpenEvent -> OpenStand(event.id, event.name, event.accessCode, event.menu, event.cupDeposit)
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

/** The stand during service, with the menu and the cup deposit frozen when the organizer opened it. */
@AggregateRoot
@ConsistentCopyVisibility
data class OpenStand internal constructor(
    @field:Identity override val id: EventId,
    val eventName: EventName,
    val accessCode: VolunteerAccessCode,
    val menu: Menu,
    val cupDeposit: CupDeposit,
) : Stand {
    override val availableActions: Set<StandAction> get() = setOf(StandAction.TAKE_AN_ORDER)

    /**
     * Lets a volunteer into the cash register if [typedCode] is the volunteer access code, and records it as wrong otherwise.
     * Once too many wrong codes were typed within a minute, on [device] or for the whole event, even the right one is refused
     * and not recorded, so that only the wrong codes themselves keep the cash register closed.
     */
    fun letInAVolunteer(
        typedCode: String,
        device: VolunteerDevice,
        wrongCodes: WrongAccessCodes,
        now: Instant,
    ) {
        val aMinuteAgo = now.minus(WRONG_CODES_WINDOW)
        if (wrongCodes.countSince(id, device, aMinuteAgo) >= MAX_WRONG_CODES_PER_DEVICE) throw TooManyWrongAccessCodes()
        if (wrongCodes.countSince(id, aMinuteAgo) >= MAX_WRONG_CODES_PER_EVENT) throw TooManyWrongAccessCodes()
        if (!accessCode.isTypedAs(typedCode)) {
            wrongCodes.record(id, device, now)
            throw WrongVolunteerAccessCode()
        }
    }

    /** Prices an order at the frozen menu and cup deposit of the stand: nothing is recorded, the order stays on the phone. */
    fun takeAnOrder(
        quantities: Map<MenuItemId, Int>,
        cups: Int,
    ): Order {
        val cupCount = CupCount.create(cups)
        if (cupCount.isAny() && !cupDeposit.lendsCups()) throw StandLendsNoCups()
        return Order.of(menu, quantities, cupCount, cupDeposit)
    }

    /** Prices the order as [takeAnOrder] does, then records it as a sale of the event paid in cash at [now]. */
    fun payAnOrderInCash(
        saleId: SaleId,
        quantities: Map<MenuItemId, Int>,
        cups: Int,
        now: Instant,
    ): Sale = pay(saleId, quantities, cups, PaymentMethod.CASH, now)

    /** Prices the order as [takeAnOrder] does, then records it as a sale of the event paid by card at [now]. */
    fun payAnOrderByCard(
        saleId: SaleId,
        quantities: Map<MenuItemId, Int>,
        cups: Int,
        now: Instant,
    ): Sale = pay(saleId, quantities, cups, PaymentMethod.CARD, now)

    private fun pay(
        saleId: SaleId,
        quantities: Map<MenuItemId, Int>,
        cups: Int,
        paymentMethod: PaymentMethod,
        now: Instant,
    ): Sale {
        val order = takeAnOrder(quantities, cups)
        if (order.isEmpty()) throw NothingToPay()
        return Sale.of(saleId, id, order.lines.map(OrderLine::toSaleLine), order.cups, order.cupDeposit, paymentMethod, now)
    }

    private companion object {
        val WRONG_CODES_WINDOW: Duration = Duration.ofMinutes(1)
        const val MAX_WRONG_CODES_PER_DEVICE = 5

        // The front draws the id of a phone: a new id at each try would get round the limit of a phone, not this one.
        const val MAX_WRONG_CODES_PER_EVENT = 30
    }
}
