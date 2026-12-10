package com.massbath.eventcashregister.domain.cupreturn

import com.massbath.eventcashregister.domain.error.NoCupsToReturn
import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

/** How many reusable cups a customer brings back at once: 1 or more. */
@ValueObject
@JvmInline
value class ReturnedCups private constructor(
    val value: Int,
) {
    operator fun times(cupDeposit: CupDeposit): Money = cupDeposit.amount * value

    fun asCupCount(): CupCount = CupCount.hydrate(value)

    companion object {
        fun create(value: Int): ReturnedCups {
            if (value < 1) throw NoCupsToReturn()
            return ReturnedCups(value)
        }

        fun hydrate(value: Int): ReturnedCups = ReturnedCups(value)
    }
}
