package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.NegativeCupDeposit
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class CupDeposit private constructor(
    val amount: Money,
) {
    // A cup deposit of 0 is how an event says its stand does not lend cups.
    fun lendsCups(): Boolean = amount.isPositive()

    companion object {
        val NONE: CupDeposit = CupDeposit(Money.ofCents(0))

        fun create(amount: Money): Either<NegativeCupDeposit, CupDeposit> =
            either {
                ensure(!amount.isNegative()) { NegativeCupDeposit }
                CupDeposit(amount)
            }

        fun hydrate(amount: Money): CupDeposit = CupDeposit(amount)
    }
}
