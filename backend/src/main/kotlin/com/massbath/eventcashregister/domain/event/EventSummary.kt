package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.time.LocalDate

@ValueObject
data class EventSummary(
    val id: EventId,
    val name: EventName,
    val date: EventDate,
    val status: EventStatus,
) {
    fun isUpcomingOn(today: LocalDate): Boolean = date.isUpcomingOn(today)
}
