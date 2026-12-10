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
     * Nothing locks the stand while a sale is saved: a payment that read the stand open just before the organizer closed it is
     * still recorded. Accepted on purpose: such a sale shows in the report the next time it is read, no sale is ever lost.
     * The same goes for a cancellation that read the stand open just before it closed: the sale is still saved cancelled, and
     * the report, read again, counts it apart. Accepted on purpose too, like the payment.
     */
    fun save(sale: Sale)

    /** The sale recorded under [saleId], whatever its event: a sale id is taken once for all events. */
    fun find(saleId: SaleId): Sale?

    /** The sale of [eventId] recorded under [saleId]: a sale of another event is not found. */
    fun get(
        eventId: EventId,
        saleId: SaleId,
    ): Sale = find(saleId)?.takeIf { it.isOf(eventId) } ?: throw SaleNotFound()

    /** Every sale recorded for [eventId], paid and cancelled, in no particular order: [Sales] puts them in order. */
    fun allOf(eventId: EventId): Sales
}
