package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class TakeAnOrder(
    private val events: EventRepository,
) {
    operator fun invoke(
        eventId: UUID,
        quantities: Map<UUID, Int>,
        cups: Int,
    ): OrderView {
        val event = events.getOpen(EventId(eventId))
        val order = event.takeAnOrder(quantities.mapKeys { (id, _) -> MenuItemId(id) }, cups)
        return OrderView.from(order)
    }
}
