package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleLine
import java.time.Instant
import java.util.UUID

data class SalesView(
    val sales: List<ListedSaleView>,
) {
    companion object {
        fun from(sales: List<Sale>): SalesView = SalesView(sales.map(ListedSaleView::from))
    }
}

data class ListedSaleView(
    val id: UUID,
    val paidAt: Instant,
    val paymentMethod: PaymentMethod,
    val totalCents: Long,
    val lines: List<ListedSaleLineView>,
    val cups: Int,
    val cancelledAt: Instant?,
) {
    companion object {
        fun from(sale: Sale): ListedSaleView =
            ListedSaleView(
                id = sale.id.value,
                paidAt = sale.paidAt,
                paymentMethod = sale.paymentMethod,
                totalCents = sale.total.cents,
                lines = sale.lines.map(ListedSaleLineView::from),
                cups = sale.cups.value,
                cancelledAt =
                    when (sale) {
                        is PaidSale -> null
                        is CancelledSale -> sale.cancelledAt
                    },
            )
    }
}

data class ListedSaleLineView(
    val name: String,
    val quantity: Int,
) {
    companion object {
        fun from(line: SaleLine): ListedSaleLineView = ListedSaleLineView(line.name.value, line.quantity.value)
    }
}
