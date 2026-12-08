package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.error.SaleAlreadyRecorded
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository

class InMemorySaleRepository : SaleRepository {
    private val sales = linkedMapOf<SaleId, Sale>()

    // Synchronized as the database is transactional: two phones paying the same order at once record it once.
    @Synchronized
    override fun save(sale: Sale) {
        val recorded = sales[sale.id]
        if (recorded == null) {
            sales[sale.id] = sale
            return
        }
        if (!recorded.isSamePaymentAs(sale)) throw SaleAlreadyRecorded()
    }

    /** Every recorded sale, in the order they were paid: what the tests check once the use case has run. */
    @Synchronized
    fun all(): List<Sale> = sales.values.toList()
}
