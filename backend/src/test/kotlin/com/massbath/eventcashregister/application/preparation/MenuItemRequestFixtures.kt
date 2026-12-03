package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId

object MenuItemRequestFixtures {
    fun addLemonade(
        eventId: EventId,
        name: String = "Lemonade 25 cl",
        category: Category = Category.DRINK,
        priceCents: Long = 200,
    ): AddAMenuItemRequest = AddAMenuItemRequest(eventId.value, name, category, priceCents)

    fun reviseIntoLemonade(
        eventId: EventId,
        itemId: MenuItemId,
        name: String = "Lemonade 25 cl",
        category: Category = Category.DRINK,
        priceCents: Long = 250,
    ): ReviseAMenuItemRequest = ReviseAMenuItemRequest(eventId.value, itemId.value, name, category, priceCents)
}
