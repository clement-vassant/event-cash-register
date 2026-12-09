package com.massbath.eventcashregister.application.checkout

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
        val stand = stands.getOpen(request.eventId)
        val payment = stand.payAnOrderInCash(request.saleId, request.selection, clock.instant())
        val recorded = sales.find(request.saleId)
        val sale = recorded?.replayedBy(payment) ?: payment
        sales.save(sale)
        return SaleView.from(sale)
    }
}
