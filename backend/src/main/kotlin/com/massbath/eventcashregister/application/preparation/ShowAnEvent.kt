package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

@PrimaryPort
class ShowAnEvent(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        id: EventId,
    ): EventView = EventView.from(events.getBy(id, association))
}
