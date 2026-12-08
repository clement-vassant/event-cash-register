package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidCupCount
import org.jmolecules.ddd.annotation.ValueObject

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

        fun hydrate(value: Int): CupCount = CupCount(value)
    }
}
