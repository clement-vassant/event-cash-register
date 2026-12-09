package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.EventSummary
import com.massbath.eventcashregister.domain.event.MyEvents
import com.massbath.eventcashregister.domain.event.OpenEvent

/** Reads the events saved in [events]. */
class InMemoryEventQueryService(
    private val events: InMemoryEventRepository,
) : EventQueryService {
    override fun findEventsOf(association: AssociationId): MyEvents =
        MyEvents.hydrate(events.all().filter { it.association == association }.map { it.toSummary() })

    private fun Event.toSummary(): EventSummary =
        EventSummary(
            id,
            name,
            date,
            when (this) {
                is EventInPreparation -> EventStatus.IN_PREPARATION
                is OpenEvent -> EventStatus.OPEN
            },
        )
}
