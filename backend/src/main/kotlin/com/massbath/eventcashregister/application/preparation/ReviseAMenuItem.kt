package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.architecture.hexagonal.PrimaryPort

// A revision replaces the whole item: the form always sends every field.
data class ReviseAMenuItemRequest(
    val eventId: EventId,
    val itemId: MenuItemId,
    val name: String,
    val category: Category,
    val price: Money,
)

@PrimaryPort
class ReviseAMenuItem(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        request: ReviseAMenuItemRequest,
    ) {
        val event = events.getInPreparation(request.eventId, association)
        val changed = event.reviseAMenuItem(request.itemId, request.name, request.category, request.price)
        events.save(changed)
    }
}
