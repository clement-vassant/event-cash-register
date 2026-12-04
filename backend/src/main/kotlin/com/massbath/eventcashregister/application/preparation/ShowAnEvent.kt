package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class ShowAnEvent(
    private val events: EventRepository,
) {
    operator fun invoke(
        organization: OrganizationId,
        id: UUID,
    ): EventView = EventView.from(events.getBy(EventId(id), organization))
}
