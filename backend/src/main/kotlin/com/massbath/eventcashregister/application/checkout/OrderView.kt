package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.Order
import java.util.UUID

data class OrderView(
    val lines: List<OrderLineView>,
    val cups: Int,
    val cupDepositCents: Long,
    val cupDepositTotalCents: Long,
    val totalCents: Long,
) {
    companion object {
        fun from(order: Order): OrderView =
            OrderView(
                lines =
                    order.lines.map {
                        OrderLineView(it.menuItemId.value, it.item.name.value, it.item.price.amount.cents, it.quantity.value, it.amount.cents)
                    },
                cups = order.cups.value,
                cupDepositCents = order.cupDeposit.amount.cents,
                cupDepositTotalCents = order.cupDepositTotal.cents,
                totalCents = order.total.cents,
            )
    }
}

data class OrderLineView(
    val menuItemId: UUID,
    val name: String,
    val priceCents: Long,
    val quantity: Int,
    val amountCents: Long,
)
