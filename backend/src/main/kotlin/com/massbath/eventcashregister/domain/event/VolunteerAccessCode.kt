package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.InvalidVolunteerAccessCode
import org.jmolecules.ddd.annotation.ValueObject
import java.security.MessageDigest

@ValueObject
@JvmInline
value class VolunteerAccessCode private constructor(
    val value: String,
) {
    companion object {
        // A string, not a number, so that a leading zero ("0482") survives.
        private val FOUR_TO_SIX_DIGITS = Regex("[0-9]{4,6}")

        fun create(value: String): VolunteerAccessCode {
            if (!FOUR_TO_SIX_DIGITS.matches(value)) throw InvalidVolunteerAccessCode()
            return VolunteerAccessCode(value)
        }

        fun hydrate(value: String): VolunteerAccessCode = VolunteerAccessCode(value)
    }

    // Constant-time comparison, so that response times do not leak how many digits of a guess are right.
    fun isTypedAs(typed: String): Boolean = MessageDigest.isEqual(value.toByteArray(), typed.toByteArray())

    // Masked so that the code never ends up in logs or error messages.
    override fun toString(): String = "VolunteerAccessCode(****)"
}
