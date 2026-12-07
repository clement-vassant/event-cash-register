package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class Price private constructor(
    val amount: Money,
) {
    companion object {
        fun create(amount: Money): Price {
            if (!amount.isPositive()) throw InvalidPrice()
            return Price(amount)
        }

        fun hydrate(amount: Money): Price = Price(amount)
    }
}
