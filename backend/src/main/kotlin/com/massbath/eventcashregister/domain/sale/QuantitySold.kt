package com.massbath.eventcashregister.domain.sale

import com.massbath.eventcashregister.domain.event.Quantity
import org.jmolecules.ddd.annotation.ValueObject

/** How many times an item was sold, across the sales of an event: none when no sale holds it. */
@ValueObject
@JvmInline
value class QuantitySold private constructor(
    val value: Int,
) {
    operator fun plus(quantity: Quantity): QuantitySold = QuantitySold(value + quantity.value)

    companion object {
        val NONE: QuantitySold = QuantitySold(0)
    }
}
