package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class Price private constructor(
    val amount: Money,
) {
    companion object {
        fun create(amount: Money): Either<InvalidPrice, Price> =
            either {
                ensure(amount.isPositive()) { InvalidPrice }
                Price(amount)
            }

        fun hydrate(amount: Money): Price = Price(amount)
    }
}
