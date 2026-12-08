package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock
import java.util.UUID

@PrimaryPort
class PayAnOrderInCash(
    private val stands: StandRepository,
    private val sales: SaleRepository,
    private val clock: Clock,
) {
    operator fun invoke(
        eventId: UUID,
        saleId: UUID,
        quantities: Map<UUID, Int>,
        cups: Int,
    ): SaleView {
        val stand = stands.getOpen(EventId(eventId))
        val sale = stand.payAnOrderInCash(SaleId(saleId), quantities.mapKeys { (id, _) -> MenuItemId(id) }, cups, clock.instant())
        sales.save(sale)
        return SaleView.from(sale)
    }
}
