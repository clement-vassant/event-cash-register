package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

@JvmInline
value class EventId(
    val value: UUID,
) : Identifier,
    Comparable<EventId> {
    override fun compareTo(other: EventId): Int = value.compareTo(other.value)

    companion object {
        fun generate(): EventId = EventId(UUID.randomUUID())
    }
}
