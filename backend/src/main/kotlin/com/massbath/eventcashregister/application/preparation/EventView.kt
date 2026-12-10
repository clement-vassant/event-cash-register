package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.ClosedEvent
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

data class EventView(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
    val status: EventStatus,
    // Only once its stand is closed: the time of the server it was closed at.
    val closedAt: Instant?,
    val cupDepositCents: Long,
    val lendsCups: Boolean,
    val paymentTerminal: PaymentTerminal,
    // Items in order of addition.
    val menu: List<MenuItemView>,
    // Actions on the event itself; those on a menu item are on the item.
    val actions: Set<EventAction>,
    // Only an open event has a volunteer cash register, reached by the QR code shown to the organizer.
    val hasAVolunteerCashRegister: Boolean,
) {
    companion object {
        private val MENU_ITEM_ACTIONS = setOf(EventAction.REVISE_A_MENU_ITEM, EventAction.REMOVE_A_MENU_ITEM)

        fun from(event: Event): EventView =
            EventView(
                id = event.id.value,
                name = event.name.value,
                date = event.date.value,
                cashFloatCents = event.cashFloat.amount.cents,
                volunteerAccessCode = event.accessCode.value,
                status = event.status,
                closedAt =
                    when (event) {
                        is EventInPreparation, is OpenEvent -> null
                        is ClosedEvent -> event.closedAt
                    },
                cupDepositCents = event.cupDeposit.amount.cents,
                lendsCups = event.cupDeposit.lendsCups(),
                paymentTerminal = event.paymentTerminal,
                menu =
                    event.menu.items.map { (id, item) ->
                        MenuItemView.from(id, item, event.availableActions intersect MENU_ITEM_ACTIONS)
                    },
                actions = event.availableActions - MENU_ITEM_ACTIONS,
                hasAVolunteerCashRegister =
                    when (event) {
                        is EventInPreparation, is ClosedEvent -> false
                        is OpenEvent -> true
                    },
            )
    }
}

data class MenuItemView(
    val id: UUID,
    val name: String,
    val category: Category,
    val priceCents: Long,
    val actions: Set<EventAction>,
) {
    companion object {
        fun from(
            id: MenuItemId,
            item: MenuItem,
            actions: Set<EventAction>,
        ): MenuItemView = MenuItemView(id.value, item.name.value, item.category, item.price.amount.cents, actions)
    }
}
