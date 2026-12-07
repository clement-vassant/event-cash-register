package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidCupCount
import org.jmolecules.ddd.annotation.ValueObject

/** How many reusable cups the customer takes with an order: never imposed, 0 for a customer who already has one. */
@ValueObject
@JvmInline
value class CupCount private constructor(
    val value: Int,
) {
    fun isAny(): Boolean = value > 0

    companion object {
        fun create(value: Int): CupCount {
            if (value < 0) throw InvalidCupCount()
            return CupCount(value)
        }
    }
}
