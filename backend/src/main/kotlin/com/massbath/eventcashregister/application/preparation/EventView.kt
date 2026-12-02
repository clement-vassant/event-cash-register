package com.massbath.eventcashregister.application.preparation

import java.time.LocalDate
import java.util.UUID

data class EventView(
    val id: UUID,
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
    val status: EventStatus,
)

enum class EventStatus { IN_PREPARATION }
