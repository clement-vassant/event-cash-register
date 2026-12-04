package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.EventStatus
import com.massbath.eventcashregister.application.preparation.EventSummaryView
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.OpenEvent
import java.time.LocalDate
import java.util.Arrays

/** Reads the events saved in [events], ordered as PostgreSQL orders them (see EventQueryServiceContract). */
class InMemoryEventQueryService(
    private val events: InMemoryEventRepository,
) : EventQueryService {
    override fun findEventsOf(
        association: AssociationId,
        today: LocalDate,
    ): List<EventSummaryView> =
        events
            .all()
            .filter { it.association == association }
            .map { it.toSummary() }
            .sortedWith(
                compareBy<EventSummaryView> { it.date.isBefore(today) }
                    .thenComparator { a, b -> if (a.date.isBefore(today)) b.date.compareTo(a.date) else a.date.compareTo(b.date) }
                    // Like COLLATE "C": the name as stored, compared code point by code point, not alphabetically.
                    .thenComparator { a, b -> compareByCodePoints(a.name, b.name) }
                    // Like PostgreSQL's uuid order, byte by byte: java.util.UUID.compareTo compares signed longs.
                    .thenBy { it.id.toString() },
            )

    private fun compareByCodePoints(
        a: String,
        b: String,
    ): Int {
        val left = a.codePoints().toArray()
        val right = b.codePoints().toArray()
        return Arrays.compare(left, right)
    }

    private fun Event.toSummary(): EventSummaryView =
        EventSummaryView(
            id.value,
            name.value,
            date.value,
            when (this) {
                is EventInPreparation -> EventStatus.IN_PREPARATION
                is OpenEvent -> EventStatus.OPEN
            },
        )
}
