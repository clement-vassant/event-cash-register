package com.massbath.eventcashregister.domain.sale

import com.massbath.eventcashregister.domain.error.SaleNotFound
import com.massbath.eventcashregister.domain.event.EventId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface SaleRepository {
    /**
     * Records a paid [sale] unless a sale is already recorded under its id: the first one stays, untouched, even when both saves
     * run at once. It judges nothing: the use case asks the sale found under that id whether the payment is that sale paid again.
     * Two different payments sent at the very same time under one id would both find none: the first is recorded, the second is
     * answered as if it were. One phone draws the id of each order, so the sale has no version.
     * Records a cancelled [sale] as cancelled once: saving it again keeps the time it was first cancelled at.
     */
    fun save(sale: Sale)

    /** The sale recorded under [saleId], whatever its event: a sale id is taken once for all events. */
    fun find(saleId: SaleId): Sale?

    /** The sale of [eventId] recorded under [saleId]: a sale of another event is not found. */
    fun get(
        eventId: EventId,
        saleId: SaleId,
    ): Sale = find(saleId)?.takeIf { it.isOf(eventId) } ?: throw SaleNotFound()
}
