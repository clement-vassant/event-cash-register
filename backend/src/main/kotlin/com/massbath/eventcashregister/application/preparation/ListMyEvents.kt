package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock
import java.time.LocalDate

@PrimaryPort
class ListMyEvents(
    private val queries: EventQueryService,
    private val clock: Clock,
) {
    operator fun invoke(association: AssociationId): List<EventSummaryView> {
        val myEvents = queries.findEventsOf(association)
        return myEvents.upcomingFirst(LocalDate.now(clock)).map(EventSummaryView::from)
    }
}
