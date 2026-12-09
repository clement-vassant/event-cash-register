package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import org.jmolecules.ddd.annotation.ValueObject
import java.text.Collator
import java.util.Locale

@ValueObject
@JvmInline
value class EventName private constructor(
    val value: String,
) : Comparable<EventName> {
    override fun compareTo(other: EventName): Int = ALPHABETICAL.compare(value, other.value)

    companion object {
        const val MAX_LENGTH = 80

        // The alphabetical order a French reader expects: « apple » before « Zumba », « Éclair » among the E.
        private val ALPHABETICAL = Collator.getInstance(Locale.FRENCH)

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
