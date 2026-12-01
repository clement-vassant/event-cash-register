package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.NegativeCashFloat
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class CashFloat private constructor(
    val amount: Money,
) {
    companion object {
        fun create(amount: Money): Either<NegativeCashFloat, CashFloat> =
            either {
                ensure(!amount.isNegative()) { NegativeCashFloat }
                CashFloat(amount)
            }

        fun hydrate(amount: Money): CashFloat = CashFloat(amount)
    }
}
