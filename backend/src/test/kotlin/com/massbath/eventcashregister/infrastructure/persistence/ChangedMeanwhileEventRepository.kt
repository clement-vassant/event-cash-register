package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

/** An in-memory repository where another organizer saves a change right after each read. */
class ChangedMeanwhileEventRepository(
    private val events: InMemoryEventRepository,
    private val changeByAnotherOrganizer: (Event) -> Event,
) : EventRepository by events {
    override fun findBy(id: EventId): Event? = events.findBy(id)?.also { read -> events.save(changeByAnotherOrganizer(read)) }
}
