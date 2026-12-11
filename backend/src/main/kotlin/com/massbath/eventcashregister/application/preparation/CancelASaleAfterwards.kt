package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

@PrimaryPort
class CancelASaleAfterwards(
    private val events: EventRepository,
    private val sales: SaleRepository,
    private val clock: Clock,
) {
    operator fun invoke(
        association: AssociationId,
        eventId: EventId,
        saleId: SaleId,
    ) {
        val event = events.getServed(eventId, association)
        val sale = sales.get(event.id, saleId)
        val cancelled = event.cancelASaleAfterwards(sale, clock.instant())
        sales.save(cancelled)
    }
}
