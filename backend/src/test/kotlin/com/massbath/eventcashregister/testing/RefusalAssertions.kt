package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.domain.error.DomainException
import kotlin.reflect.KClass
import kotlin.test.assertEquals
import kotlin.test.fail

/** The refusal the action ends with; fails if the action goes through. */
fun refusalOf(action: () -> Any?): DomainException {
    val outcome =
        try {
            action()
        } catch (refusal: DomainException) {
            return refusal
        }
    fail("Expected a refusal but got the success $outcome")
}

infix fun DomainException.shouldBe(expected: KClass<out DomainException>) = shouldList(expected)

/** Every refusal reported at once, in the order of the form. */
fun DomainException.shouldList(vararg expected: KClass<out DomainException>) {
    assertEquals(expected.toList(), reasons.map { it::class })
}
