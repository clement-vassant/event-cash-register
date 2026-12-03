package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.raise.either
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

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
    operator fun invoke(request: ReviseAMenuItemRequest): Either<MenuError, Unit> =
        either {
            val event = events.findInPreparation(EventId(request.eventId)).bind()
            val changed =
                event
                    .reviseAMenuItem(MenuItemId(request.itemId), request.name, request.category, Money.ofCents(request.priceCents))
                    .bind()
            events.save(changed).bind()
        }
}
