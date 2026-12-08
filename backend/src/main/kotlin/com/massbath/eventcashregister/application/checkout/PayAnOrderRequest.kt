package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.stand.OrderSelection

data class PayAnOrderRequest(
    val eventId: EventId,
    val saleId: SaleId,
    val selection: OrderSelection,
)
