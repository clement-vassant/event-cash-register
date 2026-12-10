package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.sale.Sales

class InMemorySaleRepository : SaleRepository {
    private val sales = linkedMapOf<SaleId, Sale>()

    // Synchronized as the database is transactional: two phones paying the same order at once record it once.
    @Synchronized
    override fun save(sale: Sale) {
        val recorded = sales[sale.id]
        when (sale) {
            // As the insert of the database, which skips an id already taken.
            is PaidSale -> if (recorded == null) sales[sale.id] = sale
            // A sale already cancelled keeps the time it was first cancelled at; as in the database, only a recorded sale is cancelled.
            is CancelledSale -> if (recorded is PaidSale) sales[sale.id] = sale
        }
    }

    @Synchronized
    override fun find(saleId: SaleId): Sale? = sales[saleId]

    // In the order they were recorded, which is the order they were paid.
    @Synchronized
    override fun allOf(eventId: EventId): Sales = Sales.hydrate(sales.values.filter { it.eventId == eventId })

    /** Every recorded sale, in the order they were paid: what the tests check once the use case has run. */
    @Synchronized
    fun all(): List<Sale> = sales.values.toList()
}
