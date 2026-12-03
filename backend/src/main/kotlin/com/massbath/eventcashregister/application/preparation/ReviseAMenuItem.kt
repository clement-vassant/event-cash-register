package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.flatMap
import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

// A revision replaces the whole item: the form always sends every field.
data class ReviseAMenuItemRequest(
    val eventId: UUID,
    val itemId: UUID,
    val name: String,
    val category: Category,
    val priceCents: Long,
)

@PrimaryPort
class ReviseAMenuItem(
    private val events: EventRepository,
) {
    operator fun invoke(request: ReviseAMenuItemRequest): Either<NonEmptyList<MenuError>, Unit> =
        MenuItem
            .create(request.name, request.category, Money.ofCents(request.priceCents))
            .flatMap { item ->
                events
                    .findInPreparation(EventId(request.eventId))
                    .flatMap { it.reviseAMenuItem(MenuItemId(request.itemId), item) }
                    .flatMap(events::save)
                    .mapLeft(::nonEmptyListOf)
            }
}
