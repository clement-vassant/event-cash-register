package com.massbath.eventcashregister.domain.cupreturn

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

/** The cup returns recorded at the stand of one event: what its report takes out of the cash box. */
@ValueObject
@ConsistentCopyVisibility
data class CupReturns private constructor(
    private val cupReturns: Set<CupReturn>,
) {
    val cupsReturned: CupCount get() = cupReturns.fold(CupCount.NONE) { cups, cupReturn -> cups + cupReturn.cups.asCupCount() }

    val cupDepositsRefunded: Money get() = cupReturns.fold(Money.ofCents(0)) { total, cupReturn -> total + cupReturn.refund }

    companion object {
        fun hydrate(cupReturns: Collection<CupReturn>): CupReturns = CupReturns(cupReturns.toSet())
    }
}
