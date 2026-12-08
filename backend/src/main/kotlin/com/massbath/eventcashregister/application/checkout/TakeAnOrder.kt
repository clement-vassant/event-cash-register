package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

data class TakeAnOrderRequest(
    val eventId: EventId,
    val quantities: Map<MenuItemId, Int>,
    val cups: Int,
)

@PrimaryPort
class TakeAnOrder(
    private val stands: StandRepository,
) {
    operator fun invoke(request: TakeAnOrderRequest): OrderView {
        val stand = stands.getOpen(request.eventId)
        val order = stand.takeAnOrder(request.quantities, request.cups)
        return OrderView.from(order)
    }
}
