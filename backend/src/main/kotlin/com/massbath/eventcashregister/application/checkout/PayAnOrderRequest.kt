package com.massbath.eventcashregister.application.checkout

import java.util.UUID

data class PayAnOrderRequest(
    val eventId: UUID,
    val saleId: UUID,
    val quantities: Map<UUID, Int>,
    val cups: Int,
)
