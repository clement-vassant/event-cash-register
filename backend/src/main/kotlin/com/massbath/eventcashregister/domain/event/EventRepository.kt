package com.massbath.eventcashregister.domain.event

import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface EventRepository {
    fun save(event: Event)

    fun findBy(id: EventId): Event?
}
