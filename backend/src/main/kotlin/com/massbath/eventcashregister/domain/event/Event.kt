package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.raise.either
import arrow.core.raise.ensure
import arrow.core.raise.zipOrAccumulate
import com.massbath.eventcashregister.domain.error.EventPreparationError
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity

@AggregateRoot
sealed interface Event {
    @get:Identity
    val id: EventId
    val menu: Menu

    // Counts the changes saved since the event was prepared: each change of the aggregate makes a new version.
    val version: Long
}

@AggregateRoot
@ConsistentCopyVisibility
data class EventInPreparation private constructor(
    @field:Identity override val id: EventId,
    val name: EventName,
    val date: EventDate,
    val cashFloat: CashFloat,
    val accessCode: VolunteerAccessCode,
    override val menu: Menu,
    override val version: Long,
) : Event {
    fun addMenuItem(
        id: MenuItemId,
        item: MenuItem,
    ): Either<MenuError, EventInPreparation> = menu.add(id, item).map { copy(menu = it, version = version + 1) }

    fun reviseMenuItem(
        id: MenuItemId,
        item: MenuItem,
    ): Either<MenuError, EventInPreparation> = menu.revise(id, item).map { copy(menu = it, version = version + 1) }

    fun removeMenuItem(id: MenuItemId): Either<MenuError, EventInPreparation> =
        menu.remove(id).map { copy(menu = it, version = version + 1) }

    companion object {
        // Every refusal is reported at once, so that the organizer can fix the whole form in one go.
        fun prepare(
            name: String,
            date: EventDate,
            cashFloat: Money,
            accessCode: String,
        ): Either<NonEmptyList<EventPreparationError>, EventInPreparation> =
            either {
                zipOrAccumulate(
                    { EventName.create(name).bind() },
                    { CashFloat.create(cashFloat).bind() },
                    { VolunteerAccessCode.create(accessCode).bind() },
                ) { validName, validCashFloat, validAccessCode ->
                    EventInPreparation(EventId.generate(), validName, date, validCashFloat, validAccessCode, Menu.empty(), version = 0)
                }
            }

        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            version: Long,
        ): EventInPreparation = EventInPreparation(id, name, date, cashFloat, accessCode, menu, version)
    }
}

// Opening the bar comes with UC4: until then an open event can only be reloaded.
@AggregateRoot
@ConsistentCopyVisibility
data class OpenEvent private constructor(
    @field:Identity override val id: EventId,
    val name: EventName,
    val date: EventDate,
    val cashFloat: CashFloat,
    val accessCode: VolunteerAccessCode,
    override val menu: Menu,
    val soldOut: Set<MenuItemId>,
    override val version: Long,
) : Event {
    // Both are idempotent: two volunteers tapping the same item at once must not see an error.
    fun markItemSoldOut(id: MenuItemId): Either<MenuError, OpenEvent> =
        either {
            ensure(id in menu) { MenuItemNotFound }
            copy(soldOut = soldOut + id, version = version + 1)
        }

    fun putItemBackOnSale(id: MenuItemId): Either<MenuError, OpenEvent> =
        either {
            ensure(id in menu) { MenuItemNotFound }
            copy(soldOut = soldOut - id, version = version + 1)
        }

    companion object {
        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            soldOut: Set<MenuItemId>,
            version: Long,
        ): OpenEvent = OpenEvent(id, name, date, cashFloat, accessCode, menu, soldOut, version)
    }
}

// Closing the bar comes with UC10: until then a closed event can only be reloaded.
@AggregateRoot
@ConsistentCopyVisibility
data class ClosedEvent private constructor(
    @field:Identity override val id: EventId,
    val name: EventName,
    val date: EventDate,
    val cashFloat: CashFloat,
    val accessCode: VolunteerAccessCode,
    override val menu: Menu,
    override val version: Long,
) : Event {
    companion object {
        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            version: Long,
        ): ClosedEvent = ClosedEvent(id, name, date, cashFloat, accessCode, menu, version)
    }
}
