package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.organization.OrganizationId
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
    operator fun invoke(
        organization: OrganizationId,
        request: ReviseAMenuItemRequest,
    ) {
        val event = events.getInPreparation(EventId(request.eventId), organization)
        val changed = event.reviseAMenuItem(MenuItemId(request.itemId), request.name, request.category, Money.ofCents(request.priceCents))
        events.save(changed)
    }
}
