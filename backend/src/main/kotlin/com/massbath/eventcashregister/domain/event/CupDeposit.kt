package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidCupDeposit
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class CupDeposit private constructor(
    val amount: Money,
) {
    fun lendsCups(): Boolean = amount.isPositive()

    fun orStarting(): CupDeposit = if (lendsCups()) this else STARTING

    operator fun times(cups: CupCount): Money = amount * cups.value

    companion object {
        val NONE: CupDeposit = CupDeposit(Money.ofCents(0))
        val STARTING: CupDeposit = CupDeposit(Money.ofCents(100))

        fun create(amount: Money): CupDeposit {
            if (!amount.isPositive()) throw InvalidCupDeposit()
            return CupDeposit(amount)
        }

        fun hydrate(amount: Money): CupDeposit = CupDeposit(amount)
    }
}
