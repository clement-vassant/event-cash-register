package com.massbath.eventcashregister.domain.error

/** Several rules broken by the same form, reported together so that the organizer can fix them in one go. */
class Rejections private constructor(
    override val reasons: List<RejectedException>,
) : RejectedException("Every listed error must be fixed.") {
    companion object {
        // A single rejection stays itself, so that its own message reaches the organizer.
        fun of(rejections: List<RejectedException>): RejectedException {
            val all = rejections.flatMap { it.reasons.filterIsInstance<RejectedException>() }
            return all.singleOrNull() ?: Rejections(all)
        }
    }
}

/** Checks every value before giving up, so that a form gets all its refusals at once rather than the first one. */
fun <A, B, R> checkAll(
    first: () -> A,
    second: () -> B,
    combine: (A, B) -> R,
): R {
    val a = attempt(first)
    val b = attempt(second)
    rejectIfAnyFailed(listOf(a, b))
    return combine(a.getOrThrow(), b.getOrThrow())
}

fun <A, B, C, R> checkAll(
    first: () -> A,
    second: () -> B,
    third: () -> C,
    combine: (A, B, C) -> R,
): R {
    val a = attempt(first)
    val b = attempt(second)
    val c = attempt(third)
    rejectIfAnyFailed(listOf(a, b, c))
    return combine(a.getOrThrow(), b.getOrThrow(), c.getOrThrow())
}

// Only rejections are gathered: any other failure is not about the form and stops right away.
private inline fun <T> attempt(check: () -> T): Result<T> =
    try {
        Result.success(check())
    } catch (rejection: RejectedException) {
        Result.failure(rejection)
    }

private fun rejectIfAnyFailed(checks: List<Result<*>>) {
    val rejections = checks.mapNotNull { it.exceptionOrNull() }.filterIsInstance<RejectedException>()
    if (rejections.isNotEmpty()) throw Rejections.of(rejections)
}
