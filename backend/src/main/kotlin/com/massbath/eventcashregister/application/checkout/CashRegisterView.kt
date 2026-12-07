package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.stand.OpenStand
import com.massbath.eventcashregister.domain.stand.StandAction
import java.util.UUID

/** What a volunteer sees of the open stand: never the figures of the organizer, such as the cash float or the access code. */
data class CashRegisterView(
    val eventName: String,
    val menu: List<CashRegisterItemView>,
    val lendsCups: Boolean,
    val cupDepositCents: Long,
    val actions: Set<StandAction>,
) {
    companion object {
        fun from(stand: OpenStand): CashRegisterView =
            CashRegisterView(
                eventName = stand.eventName.value,
                menu = stand.menu.items.map { (id, item) -> CashRegisterItemView(id.value, item.name.value, item.price.amount.cents) },
                lendsCups = stand.cupDeposit.lendsCups(),
                cupDepositCents = stand.cupDeposit.amount.cents,
                actions = stand.availableActions,
            )
    }
}

data class CashRegisterItemView(
    val id: UUID,
    val name: String,
    val priceCents: Long,
)
