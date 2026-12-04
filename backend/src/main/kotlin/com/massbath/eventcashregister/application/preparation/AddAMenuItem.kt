package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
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
    operator fun invoke(
        association: AssociationId,
        request: AddAMenuItemRequest,
    ): MenuItemId {
        val event = events.getInPreparation(EventId(request.eventId), association)
        val id = MenuItemId.generate()
        val changed = event.addAMenuItem(id, request.name, request.category, Money.ofCents(request.priceCents))
        events.save(changed)
        return id
    }
}
