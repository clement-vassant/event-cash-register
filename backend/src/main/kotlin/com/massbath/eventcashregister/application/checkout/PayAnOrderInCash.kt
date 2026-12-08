package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

@PrimaryPort
class PayAnOrderInCash(
    private val stands: StandRepository,
    private val sales: SaleRepository,
    private val clock: Clock,
) {
    operator fun invoke(request: PayAnOrderRequest): SaleView {
        val stand = stands.getOpen(EventId(request.eventId))
        val sale =
            stand.payAnOrderInCash(
                SaleId(request.saleId),
                request.quantities.mapKeys { (id, _) -> MenuItemId(id) },
                request.cups,
                clock.instant(),
            )
        sales.save(sale)
        return SaleView.from(sale)
    }
}
