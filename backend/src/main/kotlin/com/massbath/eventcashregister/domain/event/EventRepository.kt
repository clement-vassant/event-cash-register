package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.EventNotFound
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface EventRepository {
    // Optimistic locking: a save only goes through if the stored event is the version this one was changed from,
    // otherwise it throws EventChangedMeanwhile.
    fun save(event: Event)

    fun findBy(id: EventId): Event?

    fun getBy(id: EventId): Event = findBy(id) ?: throw EventNotFound(id)

    /** The event to change, as long as it can still be prepared. */
    fun getInPreparation(id: EventId): EventInPreparation =
        // Exhaustive on purpose: each new state of the event will have to say whether it can still be prepared.
        when (val event = getBy(id)) {
            is EventInPreparation -> event
        }
}
