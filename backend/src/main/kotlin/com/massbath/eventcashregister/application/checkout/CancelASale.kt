package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

@PrimaryPort
class CancelASale(
    private val sales: SaleRepository,
    private val clock: Clock,
) {
    operator fun invoke(
        eventId: EventId,
        saleId: SaleId,
    ): SaleView {
        val sale = sales.get(eventId, saleId)
        val cancelled = sale.cancel(clock.instant())
        sales.save(cancelled)
        return SaleView.from(cancelled)
    }
}
