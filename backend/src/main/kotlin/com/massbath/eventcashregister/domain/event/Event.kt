package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EmptyMenu
import com.massbath.eventcashregister.domain.error.StandLendsNoCups
import com.massbath.eventcashregister.domain.error.TooManyWrongAccessCodes
import com.massbath.eventcashregister.domain.error.WrongVolunteerAccessCode
import com.massbath.eventcashregister.domain.error.checkAll
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity
import java.time.Duration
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

    // Counts the changes saved since the event was prepared: each change of the aggregate makes a new version.
    val version: Long

    val availableActions: Set<EventAction>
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
    override val version: Long,
) : Event {
    override val availableActions: Set<EventAction>
        get() =
            buildSet {
                add(EventAction.ADD_A_MENU_ITEM)
                add(EventAction.REVISE_A_MENU_ITEM)
                add(EventAction.REMOVE_A_MENU_ITEM)
                add(EventAction.SET_THE_CUP_DEPOSIT)
                if (canOpenTheStand()) add(EventAction.OPEN_THE_STAND)
            }

    internal fun canOpenTheStand(): Boolean = !menu.isEmpty()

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

    fun setTheCupDeposit(amount: Money): EventInPreparation = copy(cupDeposit = CupDeposit.create(amount), version = version + 1)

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
                    version = 0,
                )
            }

        fun hydrate(
            id: EventId,
            association: AssociationId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            version: Long,
        ): EventInPreparation = EventInPreparation(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, version)
    }
}

/** The event during service: its menu and its cup deposit are frozen. */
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
    override val version: Long,
) : Event {
    override val availableActions: Set<EventAction> get() = emptySet()

    val cashRegisterActions: Set<CashRegisterAction> get() = setOf(CashRegisterAction.TAKE_AN_ORDER)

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

    companion object {
        private val WRONG_CODES_WINDOW: Duration = Duration.ofMinutes(1)
        private const val MAX_WRONG_CODES_PER_DEVICE = 5

        // The front draws the id of a phone: a new id at each try would get round the limit of a phone, not this one.
        private const val MAX_WRONG_CODES_PER_EVENT = 30

        // The only way into this state from preparation: the guard lives here so that no public path skips it.
        fun openedFrom(event: EventInPreparation): OpenEvent {
            if (!event.canOpenTheStand()) throw EmptyMenu()
            return with(event) {
                OpenEvent(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, version + 1)
            }
        }

        fun hydrate(
            id: EventId,
            association: AssociationId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            version: Long,
        ): OpenEvent = OpenEvent(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, version)
    }
}
