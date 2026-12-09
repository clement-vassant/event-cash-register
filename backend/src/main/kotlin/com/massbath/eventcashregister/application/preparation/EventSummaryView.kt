package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.EventStatus
import java.time.LocalDate
import java.util.UUID

data class EventSummaryView(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val status: EventStatus,
)
