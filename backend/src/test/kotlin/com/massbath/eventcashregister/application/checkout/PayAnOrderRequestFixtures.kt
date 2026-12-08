package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.stand.OrderSelection

object PayAnOrderRequestFixtures {
    fun anOrderOf(
        eventId: EventId,
        saleId: SaleId,
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
    ): PayAnOrderRequest =
        PayAnOrderRequest(
            eventId,
            saleId,
            OrderSelection.create(quantities.toMap(), cups),
        )
}
