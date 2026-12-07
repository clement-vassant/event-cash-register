package com.massbath.eventcashregister.domain.error

/**
 * A refusal of the domain. Each one belongs to a single category, which is all the API needs to answer it:
 * no adapter has to know the refusals one by one.
 */
sealed class DomainException(
    message: String,
) : RuntimeException(message) {
    // The front tells one refusal from another by this code, so renaming a refusal changes the API.
    val code: String
        get() =
            this::class
                .simpleName
                .orEmpty()
                .replace(WORD_START, "_$1")
                .uppercase()

    // A form reports every refusal at once: see Rejections.
    open val reasons: List<DomainException> get() = listOf(this)

    private companion object {
        val WORD_START = Regex("(?<=[a-z0-9])([A-Z])")
    }
}

/** The action breaks a business rule. */
abstract class RejectedException(
    message: String,
) : DomainException(message)

/** What the action targets does not exist. */
abstract class NotFoundException(
    message: String,
) : DomainException(message)

/** The action clashes with the current state of what it targets. */
abstract class ConflictException(
    message: String,
) : DomainException(message)

/** The action was tried too often: it is refused for a while, whatever the outcome of one more try. */
abstract class TooManyAttemptsException(
    message: String,
) : DomainException(message)
