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
    operator fun invoke(association: AssociationId): List<EventSummaryView> = queries.findEventsOf(association, LocalDate.now(clock))
}
