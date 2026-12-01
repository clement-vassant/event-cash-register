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
    val menu: List<MenuItemView>,
)

enum class EventStatus { IN_PREPARATION, OPEN, CLOSED }

// Items in order of addition; soldOut is only ever true while the bar is open.
data class MenuItemView(
    val id: UUID,
    val name: String,
    val category: String,
    val priceCents: Long,
    val servedInCup: Boolean,
    val soldOut: Boolean,
)
