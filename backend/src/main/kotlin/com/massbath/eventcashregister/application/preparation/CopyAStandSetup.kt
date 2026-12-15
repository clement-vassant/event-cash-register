package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

data class CopyAStandSetupRequest(
    val eventId: EventId,
    val copiedFrom: EventId,
)

@PrimaryPort
class CopyAStandSetup(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        request: CopyAStandSetupRequest,
    ) {
        val event = events.getInPreparation(request.eventId, association)
        val copiedFrom = events.getBy(request.copiedFrom, association)
        val changed = event.copyAStandSetup(copiedFrom.standSetup)
        events.save(changed)
    }
}
