package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity

@AggregateRoot
sealed interface Event {
    @get:Identity
    val id: EventId
    val menu: Menu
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
) : Event {
    fun addMenuItem(
        id: MenuItemId,
        item: MenuItem,
    ): Either<MenuError, EventInPreparation> = menu.add(id, item).map { copy(menu = it) }

    fun reviseMenuItem(
        id: MenuItemId,
        item: MenuItem,
    ): Either<MenuError, EventInPreparation> = menu.revise(id, item).map { copy(menu = it) }

    fun removeMenuItem(id: MenuItemId): Either<MenuError, EventInPreparation> = menu.remove(id).map { copy(menu = it) }

    companion object {
        fun prepare(
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
        ): EventInPreparation = EventInPreparation(EventId.generate(), name, date, cashFloat, accessCode, Menu.empty())

        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
        ): EventInPreparation = EventInPreparation(id, name, date, cashFloat, accessCode, menu)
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
) : Event {
    // Both are idempotent: two volunteers tapping the same item at once must not see an error.
    fun markItemSoldOut(id: MenuItemId): Either<MenuError, OpenEvent> =
        either {
            ensure(id in menu) { MenuItemNotFound }
            copy(soldOut = soldOut + id)
        }

    fun putItemBackOnSale(id: MenuItemId): Either<MenuError, OpenEvent> =
        either {
            ensure(id in menu) { MenuItemNotFound }
            copy(soldOut = soldOut - id)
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
        ): OpenEvent = OpenEvent(id, name, date, cashFloat, accessCode, menu, soldOut)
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
) : Event {
    companion object {
        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
        ): ClosedEvent = ClosedEvent(id, name, date, cashFloat, accessCode, menu)
    }
}
