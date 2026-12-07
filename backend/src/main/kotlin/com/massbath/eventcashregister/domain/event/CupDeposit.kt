package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.NegativeCupDeposit
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class CupDeposit private constructor(
    val amount: Money,
) {
    fun lendsCups(): Boolean = amount.isPositive()

    operator fun times(cups: CupCount): Money = amount * cups.value

    companion object {
        val NONE: CupDeposit = CupDeposit(Money.ofCents(0))

        fun create(amount: Money): CupDeposit {
            if (amount.isNegative()) throw NegativeCupDeposit()
            return CupDeposit(amount)
        }

        fun hydrate(amount: Money): CupDeposit = CupDeposit(amount)
    }
}
