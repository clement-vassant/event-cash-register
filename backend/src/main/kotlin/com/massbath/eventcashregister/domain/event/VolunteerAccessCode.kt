package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.InvalidVolunteerAccessCode
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
@JvmInline
value class VolunteerAccessCode private constructor(
    val value: String,
) {
    companion object {
        // A string, not a number, so that a leading zero ("0482") survives.
        private val FOUR_TO_SIX_DIGITS = Regex("[0-9]{4,6}")

        fun create(value: String): Either<InvalidVolunteerAccessCode, VolunteerAccessCode> =
            either {
                ensure(FOUR_TO_SIX_DIGITS.matches(value)) { InvalidVolunteerAccessCode }
                VolunteerAccessCode(value)
            }

        fun hydrate(value: String): VolunteerAccessCode = VolunteerAccessCode(value)
    }

    // Masked so that the code never ends up in logs or error messages.
    override fun toString(): String = "VolunteerAccessCode(****)"
}
