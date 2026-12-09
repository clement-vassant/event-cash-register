package com.massbath.eventcashregister.domain.sale

import com.massbath.eventcashregister.domain.error.SaleNotFound
import com.massbath.eventcashregister.domain.event.EventId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface SaleRepository {
    /**
     * Records a paid [sale] once: saving again the same payment under its id changes nothing and keeps the time it was first
     * paid at, even when both saves run at once; the sale already recorded under that id refuses any other payment
     * (SaleAlreadyRecorded), and every payment once it is cancelled (SaleCancelled).
     * Records a cancelled [sale] as cancelled once: saving it again keeps the time it was first cancelled at.
     */
    fun save(sale: Sale)

    /** The sale of [eventId] recorded under [saleId]: a sale of another event is not found. */
    fun find(
        eventId: EventId,
        saleId: SaleId,
    ): Sale?

    fun get(
        eventId: EventId,
        saleId: SaleId,
    ): Sale = find(eventId, saleId) ?: throw SaleNotFound()
}
