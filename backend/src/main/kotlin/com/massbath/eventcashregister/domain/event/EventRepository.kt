package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface EventRepository {
    // Optimistic locking: a save only goes through if the stored event is the version this one was changed from.
    fun save(event: Event): Either<EventChangedMeanwhile, Unit>

    fun findBy(id: EventId): Event?
}
