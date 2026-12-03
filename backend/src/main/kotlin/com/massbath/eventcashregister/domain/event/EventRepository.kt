package com.massbath.eventcashregister.domain.event

import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface EventRepository {
    // Optimistic locking: a save only goes through if the stored event is the version this one was changed from,
    // otherwise it throws EventChangedMeanwhile.
    fun save(event: Event)

    fun findBy(id: EventId): Event?
}
