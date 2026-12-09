package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository

class InMemorySaleRepository : SaleRepository {
    private val sales = linkedMapOf<SaleId, Sale>()

    // Synchronized as the database is transactional: two phones paying the same order at once record it once.
    @Synchronized
    override fun save(sale: Sale) {
        val recorded = sales[sale.id]
        when (sale) {
            is PaidSale -> if (recorded == null) sales[sale.id] = sale else recorded.replayedBy(sale)
            // A sale already cancelled keeps the time it was first cancelled at; as in the database, only a recorded sale is cancelled.
            is CancelledSale -> if (recorded is PaidSale) sales[sale.id] = sale
        }
    }

    @Synchronized
    override fun find(
        eventId: EventId,
        saleId: SaleId,
    ): Sale? = sales[saleId]?.takeIf { it.eventId == eventId }

    /** Every recorded sale, in the order they were paid: what the tests check once the use case has run. */
    @Synchronized
    fun all(): List<Sale> = sales.values.toList()
}
