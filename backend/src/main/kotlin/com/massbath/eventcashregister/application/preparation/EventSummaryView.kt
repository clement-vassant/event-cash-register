package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.EventSummary
import java.time.LocalDate
import java.util.UUID

data class EventSummaryView(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val status: EventStatus,
) {
    companion object {
        fun from(summary: EventSummary): EventSummaryView =
            EventSummaryView(summary.id.value, summary.name.value, summary.date.value, summary.status)
    }
}
