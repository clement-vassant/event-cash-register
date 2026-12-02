package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.nonEmptyListOf
import arrow.core.raise.either
import arrow.core.raise.ensureNotNull
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addMenuItem
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

data class AddAMenuItemRequest(
    val eventId: UUID,
    val name: String,
    val category: Category,
    val priceCents: Long,
    val servedInCup: Boolean,
)

@PrimaryPort
class AddAMenuItem(
    private val events: EventRepository,
) {
    operator fun invoke(request: AddAMenuItemRequest): Either<NonEmptyList<MenuError>, MenuItemId> =
        either {
            val event = ensureNotNull(events.findBy(EventId(request.eventId))) { nonEmptyListOf(EventNotFound) }
            val item = menuItemOf(request.name, request.category, request.priceCents, request.servedInCup)
            val id = MenuItemId.generate()
            val changed = event.addMenuItem(id, item).mapLeft(::nonEmptyListOf).bind()
            events.save(changed).mapLeft(::nonEmptyListOf).bind()
            id
        }
}
