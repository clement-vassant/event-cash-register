package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

@PrimaryPort
class StartLendingCups(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        eventId: EventId,
    ) {
        val event = events.getInPreparation(eventId, association)
        val changed = event.startLendingCups()
        events.save(changed)
    }
}
