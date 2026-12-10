package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

@PrimaryPort
class CloseTheStand(
    private val events: EventRepository,
    private val clock: Clock,
) {
    operator fun invoke(
        association: AssociationId,
        eventId: EventId,
    ) {
        val event = events.getOpen(eventId, association)
        val closed = event.closeTheStand(clock.instant())
        events.save(closed)
    }
}
