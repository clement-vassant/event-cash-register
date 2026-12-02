package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.putItemBackOnSale
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class PutAMenuItemBackOnSale(
    private val events: EventRepository,
) {
    operator fun invoke(
        eventId: UUID,
        itemId: UUID,
    ): Either<MenuError, Unit> = events.change(EventId(eventId)) { it.putItemBackOnSale(MenuItemId(itemId)) }
}
