package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

@PrimaryPort
class CancelASale(
    private val stands: StandRepository,
    private val sales: SaleRepository,
    private val clock: Clock,
) {
    operator fun invoke(
        eventId: EventId,
        saleId: SaleId,
    ): SaleView {
        val stand = stands.getOpen(eventId)
        val sale = sales.get(eventId, saleId)
        val cancelled = stand.cancelASale(sale, clock.instant())
        sales.save(cancelled)
        return SaleView.from(cancelled)
    }
}
