package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock
import java.time.LocalDate

@PrimaryPort
class ListMyEvents(
    private val queries: EventQueryService,
    private val clock: Clock,
) {
    operator fun invoke(organization: OrganizationId): List<EventSummaryView> = queries.findEventsOf(organization, LocalDate.now(clock))
}
