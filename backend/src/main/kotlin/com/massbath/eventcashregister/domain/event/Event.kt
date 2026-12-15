package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EmptyMenu
import com.massbath.eventcashregister.domain.error.EventLendsNoCups
import com.massbath.eventcashregister.domain.error.MenuNotEmpty
import com.massbath.eventcashregister.domain.error.checkAll
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.Sale
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity
import java.time.Instant

@AggregateRoot
sealed interface Event {
    @get:Identity
    val id: EventId

    // Set when the event is prepared and never changed: the association is the tenant that owns the event.
    val association: AssociationId
    val name: EventName
    val date: EventDate
    val cashFloat: CashFloat
    val accessCode: VolunteerAccessCode
    val menu: Menu
    val cupDeposit: CupDeposit
    val paymentTerminal: PaymentTerminal

    // Counts the changes saved since the event was prepared: each change of the aggregate makes a new version.
    val version: Long

    val status: EventStatus

    val availableActions: Set<EventAction>

    /** What opening the stand freezes: its menu, its cup deposit and its payment terminal. */
    val standSetup: StandSetup get() = StandSetup(menu, cupDeposit, paymentTerminal)

    companion object {
        /** The event as it was stored, in the state it was stored in. */
        fun hydrate(
            id: EventId,
            association: AssociationId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            paymentTerminal: PaymentTerminal,
            status: EventStatus,
            closedAt: Instant?,
            version: Long,
        ): Event =
            when (status) {
                EventStatus.IN_PREPARATION ->
                    EventInPreparation.of(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
                EventStatus.OPEN ->
                    OpenEvent.of(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
                EventStatus.CLOSED -> {
                    val open = OpenEvent.of(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
                    ClosedEvent.of(open, checkNotNull(closedAt) { "The closed event ${id.value} has no time its stand was closed at." })
                }
            }
    }
}

@AggregateRoot
@ConsistentCopyVisibility
data class EventInPreparation private constructor(
    @field:Identity override val id: EventId,
    override val association: AssociationId,
    override val name: EventName,
    override val date: EventDate,
    override val cashFloat: CashFloat,
    override val accessCode: VolunteerAccessCode,
    override val menu: Menu,
    override val cupDeposit: CupDeposit,
    override val paymentTerminal: PaymentTerminal,
    override val version: Long,
) : Event {
    override val status: EventStatus get() = EventStatus.IN_PREPARATION

    override val availableActions: Set<EventAction>
        get() =
            buildSet {
                add(EventAction.ADD_A_MENU_ITEM)
                add(EventAction.REVISE_A_MENU_ITEM)
                add(EventAction.REMOVE_A_MENU_ITEM)
                if (cupDeposit.lendsCups()) {
                    add(EventAction.STOP_LENDING_CUPS)
                    add(EventAction.SET_THE_CUP_DEPOSIT)
                } else {
                    add(EventAction.START_LENDING_CUPS)
                }
                add(EventAction.SET_THE_PAYMENT_TERMINAL)
                if (canCopyAStandSetup()) add(EventAction.COPY_A_STAND_SETUP)
                if (canOpenTheStand()) add(EventAction.OPEN_THE_STAND)
            }

    internal fun canOpenTheStand(): Boolean = !menu.isEmpty()

    private fun canCopyAStandSetup(): Boolean = menu.isEmpty()

    // The menu of this event is checked before the menu copied from, which may have been emptied meanwhile.
    fun copyAStandSetup(setup: StandSetup): EventInPreparation {
        if (!canCopyAStandSetup()) throw MenuNotEmpty()
        return copy(
            menu = setup.menu.copied(),
            cupDeposit = setup.cupDeposit,
            paymentTerminal = setup.paymentTerminal,
            version = version + 1,
        )
    }

    fun openTheStand(): OpenEvent = OpenEvent.openedFrom(this)

    // The item as typed is checked before the names already on the menu.
    fun addAMenuItem(
        id: MenuItemId,
        name: String,
        category: Category,
        price: Money,
    ): EventInPreparation = copy(menu = menu.add(id, MenuItem.create(name, category, price)), version = version + 1)

    fun reviseAMenuItem(
        id: MenuItemId,
        name: String,
        category: Category,
        price: Money,
    ): EventInPreparation = copy(menu = menu.revise(id, MenuItem.create(name, category, price)), version = version + 1)

    fun removeAMenuItem(id: MenuItemId): EventInPreparation = copy(menu = menu.remove(id), version = version + 1)

    // Sent again from a page that was not up to date, at a stand that already lends cups, it keeps the cup deposit.
    fun startLendingCups(): EventInPreparation = copy(cupDeposit = cupDeposit.orStarting(), version = version + 1)

    fun stopLendingCups(): EventInPreparation = copy(cupDeposit = CupDeposit.NONE, version = version + 1)

    // Checked before the amount: a page that is no longer up to date is told the event changed, not that its amount is wrong.
    fun setTheCupDeposit(amount: Money): EventInPreparation {
        if (!cupDeposit.lendsCups()) throw EventLendsNoCups()
        return copy(cupDeposit = CupDeposit.create(amount), version = version + 1)
    }

    fun setThePaymentTerminal(paymentTerminal: PaymentTerminal): EventInPreparation =
        copy(paymentTerminal = paymentTerminal, version = version + 1)

    companion object {
        // Every refusal is reported at once, so that the organizer can fix the whole form in one go.
        fun prepare(
            association: AssociationId,
            name: String,
            date: EventDate,
            cashFloat: Money,
            accessCode: String,
        ): EventInPreparation =
            checkAll(
                { EventName.create(name) },
                { CashFloat.create(cashFloat) },
                { VolunteerAccessCode.create(accessCode) },
            ) { validName, validCashFloat, validAccessCode ->
                EventInPreparation(
                    EventId.generate(),
                    association,
                    validName,
                    date,
                    validCashFloat,
                    validAccessCode,
                    Menu.empty(),
                    CupDeposit.NONE,
                    PaymentTerminal.AVAILABLE,
                    version = 0,
                )
            }

        internal fun of(
            id: EventId,
            association: AssociationId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            paymentTerminal: PaymentTerminal,
            version: Long,
        ): EventInPreparation =
            EventInPreparation(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
    }
}

/** An event whose stand opened, open or closed since: it has sales and a report. */
sealed interface ServedEvent : Event {
    /**
     * Cancels [sale], a sale of this event, at [now], whatever its age: closing the stand stops the volunteers, not the
     * organizer, who counts the cash box once the stand is closed. The event itself does not change.
     */
    fun cancelASaleAfterwards(
        sale: Sale,
        now: Instant,
    ): CancelledSale =
        when (sale) {
            is PaidSale -> sale.cancel(now)
            is CancelledSale -> sale.cancel(now)
        }
}

/** The event once its stand is open: its menu and its cup deposit are frozen, and the service goes on at its stand. */
@AggregateRoot
@ConsistentCopyVisibility
data class OpenEvent private constructor(
    @field:Identity override val id: EventId,
    override val association: AssociationId,
    override val name: EventName,
    override val date: EventDate,
    override val cashFloat: CashFloat,
    override val accessCode: VolunteerAccessCode,
    override val menu: Menu,
    override val cupDeposit: CupDeposit,
    override val paymentTerminal: PaymentTerminal,
    override val version: Long,
) : ServedEvent {
    override val status: EventStatus get() = EventStatus.OPEN

    override val availableActions: Set<EventAction>
        get() = setOf(EventAction.CLOSE_THE_STAND, EventAction.SHOW_THE_EVENT_REPORT, EventAction.LIST_THE_SALES)

    /** Closes the stand at [now], the time of the server: from then on nothing is sold or cancelled, for good. */
    fun closeTheStand(now: Instant): ClosedEvent = ClosedEvent.closedFrom(this, now)

    companion object {
        // The only way into this state from preparation: the guard lives here so that no public path skips it.
        fun openedFrom(event: EventInPreparation): OpenEvent {
            if (!event.canOpenTheStand()) throw EmptyMenu()
            return with(event) {
                OpenEvent(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version + 1)
            }
        }

        internal fun of(
            id: EventId,
            association: AssociationId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            paymentTerminal: PaymentTerminal,
            version: Long,
        ): OpenEvent = OpenEvent(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
    }
}

/** The event once its stand is closed, for good: it keeps everything as it was served, and the time its stand was closed at. */
@AggregateRoot
@ConsistentCopyVisibility
data class ClosedEvent private constructor(
    @field:Identity override val id: EventId,
    override val association: AssociationId,
    override val name: EventName,
    override val date: EventDate,
    override val cashFloat: CashFloat,
    override val accessCode: VolunteerAccessCode,
    override val menu: Menu,
    override val cupDeposit: CupDeposit,
    override val paymentTerminal: PaymentTerminal,
    override val version: Long,
    val closedAt: Instant,
) : ServedEvent {
    override val status: EventStatus get() = EventStatus.CLOSED

    override val availableActions: Set<EventAction> get() = setOf(EventAction.SHOW_THE_EVENT_REPORT, EventAction.LIST_THE_SALES)

    companion object {
        // The only way into this state: closing the stand counts as a change of the event.
        fun closedFrom(
            event: OpenEvent,
            now: Instant,
        ): ClosedEvent = of(event, now).copy(version = event.version + 1)

        internal fun of(
            event: OpenEvent,
            closedAt: Instant,
        ): ClosedEvent =
            with(event) {
                ClosedEvent(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version, closedAt)
            }
    }
}
