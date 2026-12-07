package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.CashRegisterAction
import com.massbath.eventcashregister.domain.event.OpenEvent
import java.util.UUID

/** What a volunteer sees of the event: never the figures of the organizer, such as the cash float or the access code. */
data class CashRegisterView(
    val eventName: String,
    val menu: List<CashRegisterItemView>,
    val lendsCups: Boolean,
    val cupDepositCents: Long,
    val actions: Set<CashRegisterAction>,
) {
    companion object {
        fun from(event: OpenEvent): CashRegisterView =
            CashRegisterView(
                eventName = event.name.value,
                menu = event.menu.items.map { (id, item) -> CashRegisterItemView(id.value, item.name.value, item.price.amount.cents) },
                lendsCups = event.cupDeposit.lendsCups(),
                cupDepositCents = event.cupDeposit.amount.cents,
                actions = event.cashRegisterActions,
            )
    }
}

data class CashRegisterItemView(
    val id: UUID,
    val name: String,
    val priceCents: Long,
)
