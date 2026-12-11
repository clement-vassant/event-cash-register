package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock
import java.time.LocalDate

@PrimaryPort
class ShowAnEvent(
    private val events: EventRepository,
    private val queries: EventQueryService,
    private val clock: Clock,
) {
    operator fun invoke(
        association: AssociationId,
        id: EventId,
    ): EventView {
        val event = events.getBy(id, association)
        val standSetupsToCopy =
            if (EventAction.COPY_A_STAND_SETUP in event.availableActions) {
                queries.findStandSetupsToCopyOf(association).upcomingFirst(LocalDate.now(clock))
            } else {
                emptyList()
            }
        return EventView.from(event, standSetupsToCopy)
    }
}
