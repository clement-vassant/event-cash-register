package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

@JvmInline
value class EventId(
    val value: UUID,
) : Identifier {
    companion object {
        fun generate(): EventId = EventId(UUID.randomUUID())
    }
}
