package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

class InMemoryEventRepository : EventRepository {
    private val events = linkedMapOf<EventId, Event>()

    // Same optimistic locking as the database: the stored event must be the version this one was changed from.
    override fun save(event: Event) {
        val stored = events[event.id]
        val expected = if (event.version == 0L) stored == null else stored?.version == event.version - 1
        if (!expected) throw EventChangedMeanwhile()
        events[event.id] = event
    }

    // An event of another association is out of reach, as if it did not exist.
    override fun findBy(
        id: EventId,
        association: AssociationId,
    ): Event? = events[id]?.takeIf { it.association == association }

    override fun findBy(id: EventId): Event? = events[id]

    /** Every saved event, whatever its association: what the tests check once the use case has run. */
    fun all(): List<Event> = events.values.toList()
}
