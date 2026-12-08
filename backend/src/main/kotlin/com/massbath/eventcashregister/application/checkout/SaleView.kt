package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import java.util.UUID

data class SaleView(
    val id: UUID,
    val totalCents: Long,
    val paymentMethod: PaymentMethod,
) {
    companion object {
        fun from(sale: Sale): SaleView = SaleView(sale.id.value, sale.total.cents, sale.paymentMethod)
    }
}
