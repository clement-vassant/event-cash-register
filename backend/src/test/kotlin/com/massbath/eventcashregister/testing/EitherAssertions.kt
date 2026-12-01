package com.massbath.eventcashregister.testing

import arrow.core.Either
import kotlin.test.assertEquals
import kotlin.test.fail

fun <E, A> Either<E, A>.shouldBeRight(): A =
    fold(
        ifLeft = { error -> fail("Expected a success but got the refusal $error") },
        ifRight = { it },
    )

infix fun <E, A> Either<E, A>.shouldBeLeft(expected: E) {
    fold(
        ifLeft = { error -> assertEquals(expected, error) },
        ifRight = { value -> fail("Expected the refusal $expected but got the success $value") },
    )
}
