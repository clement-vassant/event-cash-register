package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.checkAll
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity

@AggregateRoot
sealed interface Event {
    @get:Identity
    val id: EventId

    // Set when the event is prepared and never changed: the organization is the tenant that owns the event.
    val organization: OrganizationId
    val menu: Menu

    // Counts the changes saved since the event was prepared: each change of the aggregate makes a new version.
    val version: Long

    val availableActions: Set<EventAction>
}

@AggregateRoot
@ConsistentCopyVisibility
data class EventInPreparation private constructor(
    @field:Identity override val id: EventId,
    override val organization: OrganizationId,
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
            organization: OrganizationId,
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
                    organization,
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
            organization: OrganizationId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
            cupDeposit: CupDeposit,
            version: Long,
        ): EventInPreparation = EventInPreparation(id, organization, name, date, cashFloat, accessCode, menu, cupDeposit, version)
    }
}
