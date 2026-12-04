package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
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
        association: AssociationId,
        eventId: UUID,
        itemId: UUID,
    ) {
        val event = events.getInPreparation(EventId(eventId), association)
        val changed = event.removeAMenuItem(MenuItemId(itemId))
        events.save(changed)
    }
}
