package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidCupCount
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class CupCount private constructor(
    val value: Int,
) {
    fun isAny(): Boolean = value > 0

    operator fun plus(other: CupCount): CupCount = CupCount(value + other.value)

    // Below 0 when more cups came back than were lent: not a count of cups, so it is no CupCount.
    operator fun minus(other: CupCount): Int = value - other.value

    companion object {
        val NONE: CupCount = CupCount(0)

        fun create(value: Int): CupCount {
            if (value < 0) throw InvalidCupCount()
            return CupCount(value)
        }

        fun hydrate(value: Int): CupCount = CupCount(value)
    }
}
