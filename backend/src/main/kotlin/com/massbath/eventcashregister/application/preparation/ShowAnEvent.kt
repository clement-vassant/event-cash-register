package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class ShowAnEvent(
    private val events: EventRepository,
) {
    operator fun invoke(id: UUID): EventView = EventView.from(events.findBy(EventId(id)) ?: throw EventNotFound(EventId(id)))
}
