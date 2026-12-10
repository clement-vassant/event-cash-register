package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.sale.SaleRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

@PrimaryPort
class ListTheSales(
    private val events: EventRepository,
    private val sales: SaleRepository,
) {
    operator fun invoke(
        association: AssociationId,
        eventId: EventId,
    ): SalesView {
        events.getServed(eventId, association)
        return SalesView.from(sales.allOf(eventId).mostRecentFirst())
    }
}
