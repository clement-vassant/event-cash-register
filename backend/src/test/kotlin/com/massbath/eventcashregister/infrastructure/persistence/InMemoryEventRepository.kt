package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

class InMemoryEventRepository : EventRepository {
    private val events = linkedMapOf<EventId, Event>()

    override fun save(event: Event) {
        events[event.id] = event
    }

    override fun findBy(id: EventId): Event? = events[id]

    fun all(): List<Event> = events.values.toList()
}
