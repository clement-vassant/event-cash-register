package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.raise.either
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class RemoveAMenuItem(
    private val events: EventRepository,
) {
    operator fun invoke(
        eventId: UUID,
        itemId: UUID,
    ): Either<MenuError, Unit> =
        either {
            events.change(EventId(eventId)) { it.removeAMenuItem(MenuItemId(itemId)).bind() }.bind()
        }
}
