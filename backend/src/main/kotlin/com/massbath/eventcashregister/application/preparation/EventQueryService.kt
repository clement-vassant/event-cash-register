package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.MyEvents
import org.jmolecules.architecture.hexagonal.SecondaryPort

@SecondaryPort
interface EventQueryService {
    fun findEventsOf(association: AssociationId): MyEvents
}
