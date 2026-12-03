package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.NegativeCashFloat
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class CashFloat private constructor(
    val amount: Money,
) {
    companion object {
        fun create(amount: Money): CashFloat {
            if (amount.isNegative()) throw NegativeCashFloat()
            return CashFloat(amount)
        }

        fun hydrate(amount: Money): CashFloat = CashFloat(amount)
    }
}
