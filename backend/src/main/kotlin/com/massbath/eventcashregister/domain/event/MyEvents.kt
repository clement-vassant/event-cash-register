package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.time.LocalDate

@ValueObject
class MyEvents private constructor(
    private val events: List<EventSummary>,
) {
    fun upcomingFirst(today: LocalDate): List<EventSummary> = events.inTheOrderOfMyEvents(today) { it }

    companion object {
        fun hydrate(events: List<EventSummary>): MyEvents = MyEvents(events)
    }
}

// The id settles namesakes of the same date, so that they never swap from one reading to the next.
private val ON_THE_SAME_DATE = compareBy<EventSummary> { it.name }.thenBy { it.id }
private val NEAREST_FIRST = compareBy<EventSummary> { it.date }.then(ON_THE_SAME_DATE)
private val MOST_RECENT_FIRST = compareByDescending<EventSummary> { it.date }.then(ON_THE_SAME_DATE)

/** Upcoming events first, from the nearest; then past events, from the most recent: the order of « Mes événements ». */
internal fun <T> List<T>.inTheOrderOfMyEvents(
    today: LocalDate,
    summaryOf: (T) -> EventSummary,
): List<T> {
    val (upcoming, past) = partition { summaryOf(it).isUpcomingOn(today) }
    return upcoming.sortedWith(compareBy(NEAREST_FIRST, summaryOf)) + past.sortedWith(compareBy(MOST_RECENT_FIRST, summaryOf))
}
