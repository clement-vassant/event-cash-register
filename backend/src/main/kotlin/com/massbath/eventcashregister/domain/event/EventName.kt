package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import com.massbath.eventcashregister.domain.error.EventPreparationError
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class EventName private constructor(
    val value: String,
) {
    companion object {
        const val MAX_LENGTH = 80

        fun create(value: String): Either<EventPreparationError, EventName> =
            either {
                val trimmed = value.trim()
                ensure(trimmed.isNotEmpty()) { EmptyEventName }
                // Counted in code points, like PostgreSQL's varchar: an emoji is one character, not two UTF-16 units.
                ensure(trimmed.codePointCount(0, trimmed.length) <= MAX_LENGTH) { EventNameTooLong }
                EventName(trimmed)
            }

        fun hydrate(value: String): EventName = EventName(value)
    }
}
