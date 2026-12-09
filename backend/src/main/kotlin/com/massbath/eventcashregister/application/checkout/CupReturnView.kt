package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import java.util.UUID

data class CupReturnView(
    val id: UUID,
    val cups: Int,
    val refundCents: Long,
) {
    companion object {
        fun from(cupReturn: CupReturn): CupReturnView = CupReturnView(cupReturn.id.value, cupReturn.cups.value, cupReturn.refund.cents)
    }
}
