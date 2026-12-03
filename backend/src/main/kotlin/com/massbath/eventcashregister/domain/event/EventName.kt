package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class EventName private constructor(
    val value: String,
) {
    companion object {
        const val MAX_LENGTH = 80

        fun create(value: String): EventName {
            val trimmed = value.trim()
            if (trimmed.isEmpty()) throw EmptyEventName()
            // Counted in code points, like PostgreSQL's varchar: an emoji is one character, not two UTF-16 units.
            if (trimmed.codePointCount(0, trimmed.length) > MAX_LENGTH) throw EventNameTooLong(MAX_LENGTH)
            return EventName(trimmed)
        }

        fun hydrate(value: String): EventName = EventName(value)
    }
}
