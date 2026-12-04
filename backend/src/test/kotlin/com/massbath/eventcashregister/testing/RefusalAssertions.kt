package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.domain.error.DomainException
import org.assertj.core.api.Assertions.assertThat
import kotlin.reflect.KClass

/** The refusal the action ends with; fails if the action goes through. */
fun refusalOf(action: () -> Any?): DomainException {
    val outcome =
        try {
            action()
        } catch (refusal: DomainException) {
            return refusal
        }
    throw AssertionError("Expected a refusal but got the success $outcome")
}

infix fun DomainException.shouldBe(expected: KClass<out DomainException>) = shouldList(expected)

/** Every refusal reported at once, in the order of the form. */
fun DomainException.shouldList(vararg expected: KClass<out DomainException>) {
    assertThat(reasons.map { it::class }).containsExactly(*expected)
}
