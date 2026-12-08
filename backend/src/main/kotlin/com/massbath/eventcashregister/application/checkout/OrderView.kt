package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.stand.Order
import com.massbath.eventcashregister.domain.stand.StandAction
import java.util.UUID

data class OrderView(
    val lines: List<OrderLineView>,
    val cups: Int,
    val cupDepositCents: Long,
    val cupDepositTotalCents: Long,
    val totalCents: Long,
    val actions: Set<StandAction>,
) {
    companion object {
        fun from(order: Order): OrderView =
            OrderView(
                lines =
                    order.lines.map {
                        OrderLineView(
                            menuItemId = it.menuItemId.value,
                            name = it.item.name.value,
                            priceCents = it.item.price.amount.cents,
                            quantity = it.quantity.value,
                            amountCents = it.amount.cents,
                        )
                    },
                cups = order.cups.value,
                cupDepositCents = order.cupDeposit.amount.cents,
                cupDepositTotalCents = order.cupDepositTotal.cents,
                totalCents = order.total.cents,
                actions = order.availableActions,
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
