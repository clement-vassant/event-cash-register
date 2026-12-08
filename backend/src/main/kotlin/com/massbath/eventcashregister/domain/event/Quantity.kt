package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidQuantity
import org.jmolecules.ddd.annotation.ValueObject

/** How many times an item is in an order. */
@ValueObject
@JvmInline
value class Quantity private constructor(
    val value: Int,
) {
    companion object {
        fun create(value: Int): Quantity {
            if (value < 1) throw InvalidQuantity()
            return Quantity(value)
        }

        fun hydrate(value: Int): Quantity = Quantity(value)
    }
}
