package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleRepository

class InMemorySaleRepositoryTest : SaleRepositoryContract {
    private val inMemorySales = InMemorySaleRepository()

    override val events: EventRepository = InMemoryEventRepository()
    override val sales: SaleRepository = inMemorySales

    override fun recordedSalesOf(event: EventId): List<Sale> = inMemorySales.all().filter { it.eventId == event }
}
