package com.massbath.eventcashregister.application.preparation

import org.jmolecules.architecture.hexagonal.SecondaryPort
import java.util.UUID

@SecondaryPort
interface EventQueryService {
    fun findEvent(id: UUID): EventView?
}
