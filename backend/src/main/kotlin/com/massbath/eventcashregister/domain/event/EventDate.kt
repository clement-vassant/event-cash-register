package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.time.LocalDate

@ValueObject
@JvmInline
value class EventDate(
    val value: LocalDate,
) : Comparable<EventDate> {
    fun isUpcomingOn(today: LocalDate): Boolean = !value.isBefore(today)

    override fun compareTo(other: EventDate): Int = value.compareTo(other.value)
}
