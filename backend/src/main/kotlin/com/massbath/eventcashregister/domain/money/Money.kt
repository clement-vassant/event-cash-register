package com.massbath.eventcashregister.domain.money

import org.jmolecules.ddd.annotation.ValueObject

// Money may be negative (a cash discrepancy can be): each concept built on it sets its own bounds.
@ValueObject
@JvmInline
value class Money private constructor(
    val cents: Long,
) {
    fun isNegative(): Boolean = cents < 0

    fun isPositive(): Boolean = cents > 0

    operator fun plus(other: Money): Money = Money(cents + other.cents)

    operator fun minus(other: Money): Money = Money(cents - other.cents)

    operator fun times(count: Int): Money = Money(cents * count)

    companion object {
        fun ofCents(cents: Long): Money = Money(cents)
    }
}
