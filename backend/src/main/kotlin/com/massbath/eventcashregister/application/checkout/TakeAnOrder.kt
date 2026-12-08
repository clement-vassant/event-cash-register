package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class TakeAnOrder(
    private val stands: StandRepository,
) {
    operator fun invoke(
        eventId: UUID,
        quantities: Map<UUID, Int>,
        cups: Int,
    ): OrderView {
        val stand = stands.getOpen(EventId(eventId))
        val order = stand.takeAnOrder(quantities.mapKeys { (id, _) -> MenuItemId(id) }, cups)
        return OrderView.from(order)
    }
}
