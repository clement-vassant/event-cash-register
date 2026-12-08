package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.sale.SaleId

data class PayAnOrderRequest(
    val eventId: EventId,
    val saleId: SaleId,
    val quantities: Map<MenuItemId, Int>,
    val cups: Int,
)
