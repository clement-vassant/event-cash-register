package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.money.Money

object MenuItemRequestFixtures {
    fun addLemonade(
        eventId: EventId,
        name: String = "Lemonade 25 cl",
        category: Category = Category.DRINK,
        priceCents: Long = 200,
    ): AddAMenuItemRequest = AddAMenuItemRequest(eventId, name, category, Money.ofCents(priceCents))

    fun reviseIntoLemonade(
        eventId: EventId,
        itemId: MenuItemId,
        name: String = "Lemonade 25 cl",
        category: Category = Category.DRINK,
        priceCents: Long = 250,
    ): ReviseAMenuItemRequest = ReviseAMenuItemRequest(eventId, itemId, name, category, Money.ofCents(priceCents))
}
