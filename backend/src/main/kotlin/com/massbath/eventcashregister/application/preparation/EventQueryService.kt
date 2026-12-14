package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.MyEvents
import com.massbath.eventcashregister.domain.event.StandSetupsToCopy
import org.jmolecules.architecture.hexagonal.SecondaryPort

@SecondaryPort
interface EventQueryService {
    fun findEventsOf(association: AssociationId): MyEvents

    /** The stand setup of every event of [association], whatever its status and even with an empty menu. */
    fun findStandSetupsToCopyOf(association: AssociationId): StandSetupsToCopy
}
