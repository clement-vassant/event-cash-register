package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import java.time.LocalDate
import java.util.UUID

data class EventView(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
    val status: EventStatus,
    val cupDepositCents: Long,
    val lendsCups: Boolean,
    // Items in order of addition.
    val menu: List<MenuItemView>,
    // Actions on the event itself; those on a menu item are on the item.
    val actions: Set<EventAction>,
) {
    companion object {
        private val MENU_ITEM_ACTIONS = setOf(EventAction.REVISE_A_MENU_ITEM, EventAction.REMOVE_A_MENU_ITEM)

        fun from(event: Event): EventView =
            when (event) {
                is EventInPreparation ->
                    EventView(
                        id = event.id.value,
                        name = event.name.value,
                        date = event.date.value,
                        cashFloatCents = event.cashFloat.amount.cents,
                        volunteerAccessCode = event.accessCode.value,
                        status = EventStatus.IN_PREPARATION,
                        cupDepositCents = event.cupDeposit.amount.cents,
                        lendsCups = event.cupDeposit.lendsCups(),
                        menu =
                            event.menu.items.map { (id, item) ->
                                MenuItemView.from(
                                    id,
                                    item,
                                    event.availableActions intersect MENU_ITEM_ACTIONS,
                                )
                            },
                        actions = event.availableActions - MENU_ITEM_ACTIONS,
                    )
            }
    }
}

enum class EventStatus { IN_PREPARATION }

data class MenuItemView(
    val id: UUID,
    val name: String,
    val category: String,
    val priceCents: Long,
    val actions: Set<EventAction>,
) {
    companion object {
        fun from(
            id: MenuItemId,
            item: MenuItem,
            actions: Set<EventAction>,
        ): MenuItemView = MenuItemView(id.value, item.name.value, item.category.name, item.price.amount.cents, actions)
    }
}
