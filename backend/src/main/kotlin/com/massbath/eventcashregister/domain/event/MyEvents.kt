package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.time.LocalDate

@ValueObject
class MyEvents private constructor(
    private val events: List<EventSummary>,
) {
    fun upcomingFirst(today: LocalDate): List<EventSummary> {
        val (upcoming, past) = events.partition { it.isUpcomingOn(today) }
        return upcoming.sortedWith(NEAREST_FIRST) + past.sortedWith(MOST_RECENT_FIRST)
    }

    companion object {
        // The id settles namesakes of the same date, so that they never swap from one reading to the next.
        private val ON_THE_SAME_DATE = compareBy<EventSummary> { it.name }.thenBy { it.id }
        private val NEAREST_FIRST = compareBy<EventSummary> { it.date }.then(ON_THE_SAME_DATE)
        private val MOST_RECENT_FIRST = compareByDescending<EventSummary> { it.date }.then(ON_THE_SAME_DATE)

        fun hydrate(events: List<EventSummary>): MyEvents = MyEvents(events)
    }
}
