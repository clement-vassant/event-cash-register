package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.jmolecules.architecture.hexagonal.PrimaryPort

@PrimaryPort
class RemoveAMenuItem(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        eventId: EventId,
        itemId: MenuItemId,
    ) {
        val event = events.getInPreparation(eventId, association)
        val changed = event.removeAMenuItem(itemId)
        events.save(changed)
    }
}
