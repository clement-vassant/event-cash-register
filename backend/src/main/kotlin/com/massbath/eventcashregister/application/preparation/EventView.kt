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

enum class EventStatus { IN_PREPARATION }

// Filled in with UC2, when items can be added to the menu.
data class MenuItemView(
    val name: String,
)
