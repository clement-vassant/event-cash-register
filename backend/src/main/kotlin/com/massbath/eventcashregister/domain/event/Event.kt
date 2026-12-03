package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.raise.either
import arrow.core.raise.zipOrAccumulate
import com.massbath.eventcashregister.domain.error.EventPreparationError
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.NegativeCupDeposit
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

    val availableActions: Set<EventAction>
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
    val cupDeposit: CupDeposit,
    override val version: Long,
) : Event {
    override val availableActions: Set<EventAction>
        get() =
            setOf(
                EventAction.ADD_A_MENU_ITEM,
                EventAction.REVISE_A_MENU_ITEM,
                EventAction.REMOVE_A_MENU_ITEM,
                EventAction.SET_THE_CUP_DEPOSIT,
            )

    // The item as typed is checked before the names already on the menu.
    fun addAMenuItem(
        id: MenuItemId,
        name: String,
        category: Category,
        price: Money,
    ): Either<MenuError, EventInPreparation> =
        either {
            val item = MenuItem.create(name, category, price).bind()
            copy(menu = menu.add(id, item).bind(), version = version + 1)
        }

    // A revision replaces the whole item: the form always sends every field.
    fun reviseAMenuItem(
        id: MenuItemId,
        name: String,
        category: Category,
        price: Money,
    ): Either<MenuError, EventInPreparation> =
        either {
            val item = MenuItem.create(name, category, price).bind()
            copy(menu = menu.revise(id, item).bind(), version = version + 1)
        }

    fun removeAMenuItem(id: MenuItemId): Either<MenuError, EventInPreparation> =
        menu.remove(id).map { copy(menu = it, version = version + 1) }

    // Setting the same amount again is still a change: it makes a new version.
    fun setTheCupDeposit(amount: Money): Either<NegativeCupDeposit, EventInPreparation> =
        CupDeposit.create(amount).map { copy(cupDeposit = it, version = version + 1) }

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
                    EventInPreparation(
                        EventId.generate(),
                        validName,
                        date,
                        validCashFloat,
                        validAccessCode,
                        Menu.empty(),
                        CupDeposit.NONE,
                        version = 0,
                    )
                }
            }

        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            version: Long,
        ): EventInPreparation = EventInPreparation(id, name, date, cashFloat, accessCode, menu, cupDeposit, version)
    }
}
