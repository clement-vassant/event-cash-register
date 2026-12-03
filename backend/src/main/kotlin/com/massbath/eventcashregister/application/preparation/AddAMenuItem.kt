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

data class AddAMenuItemRequest(
    val eventId: UUID,
    val name: String,
    val category: Category,
    val priceCents: Long,
)

@PrimaryPort
class AddAMenuItem(
    private val events: EventRepository,
) {
    operator fun invoke(request: AddAMenuItemRequest): Either<NonEmptyList<MenuError>, MenuItemId> {
        val id = MenuItemId.generate()
        return MenuItem
            .create(request.name, request.category, Money.ofCents(request.priceCents))
            .flatMap { item ->
                events
                    .findInPreparation(EventId(request.eventId))
                    .flatMap { it.addAMenuItem(id, item) }
                    .flatMap(events::save)
                    .mapLeft(::nonEmptyListOf)
            }
            .map { id }
    }
}
