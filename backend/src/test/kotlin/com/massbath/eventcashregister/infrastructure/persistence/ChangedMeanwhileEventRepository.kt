package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

/** An in-memory repository where another organizer saves a change right after each read. */
class ChangedMeanwhileEventRepository(
    private val events: InMemoryEventRepository,
    private val changeByAnotherOrganizer: (Event) -> Event,
) : EventRepository {
    // Not delegated with `by`: getBy, getInPreparation and getOpen must read through the findBy below.
    override fun save(event: Event) = events.save(event)

    override fun findBy(
        id: EventId,
        association: AssociationId,
    ): Event? = events.findBy(id, association)?.also { read -> events.save(changeByAnotherOrganizer(read)) }

    override fun findBy(id: EventId): Event? = events.findBy(id)
}
