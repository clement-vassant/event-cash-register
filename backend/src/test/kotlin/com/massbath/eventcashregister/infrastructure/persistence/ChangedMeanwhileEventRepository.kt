package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.organization.OrganizationId

/** An in-memory repository where another organizer saves a change right after each read. */
class ChangedMeanwhileEventRepository(
    private val events: InMemoryEventRepository,
    private val changeByAnotherOrganizer: (Event) -> Event,
) : EventRepository {
    // Not delegated with `by`: getBy and getInPreparation must read through the findBy below.
    override fun save(event: Event) = events.save(event)

    override fun findBy(
        id: EventId,
        organization: OrganizationId,
    ): Event? = events.findBy(id, organization)?.also { read -> events.save(changeByAnotherOrganizer(read)) }
}
