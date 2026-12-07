package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.Stand
import com.massbath.eventcashregister.domain.stand.StandRepository

/** Reads the stands from [events], as the database does from the rows of the event. */
class InMemoryStandRepository(
    private val events: InMemoryEventRepository,
) : StandRepository {
    override fun findBy(id: EventId): Stand? = events.all().find { it.id == id }?.let(Stand::of)
}
