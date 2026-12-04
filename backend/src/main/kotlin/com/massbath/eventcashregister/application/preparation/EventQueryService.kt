package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import java.time.LocalDate

@SecondaryPort
interface EventQueryService {
    /**
     * The events of [organization]: upcoming ones first ([today] included), from the nearest; then past ones, from the most recent.
     * On the same date, by name as stored, compared code point by code point, then by id.
     */
    fun findEventsOf(
        organization: OrganizationId,
        today: LocalDate,
    ): List<EventSummaryView>
}
