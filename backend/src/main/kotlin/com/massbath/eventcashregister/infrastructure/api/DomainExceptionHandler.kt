package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.error.ConflictException
import com.massbath.eventcashregister.domain.error.DomainException
import com.massbath.eventcashregister.domain.error.NotFoundException
import com.massbath.eventcashregister.domain.error.RejectedException
import com.massbath.eventcashregister.domain.error.TooManyAttemptsException
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

/**
 * The single place where an exception becomes an HTTP answer: the category of a refusal of the domain gives the status,
 * anything else is an unexpected error (500).
 *
 * Both handlers live in this one advice on purpose: within an advice the closest match wins, so a refusal never
 * falls into the catch-all, whereas between two advices of the same order the first one found would take it.
 * Spring's own errors (such as an unreadable body) are answered before, by the problem details handler of Spring Boot.
 */
@RestControllerAdvice
class DomainExceptionHandler {
    @ExceptionHandler
    fun handle(refusal: DomainException): ProblemDetail {
        val status = refusal.status()
        val codes = refusal.reasons.map { it.code }
        // A refusal is an expected answer: no stack trace. A conflict deserves more attention, as it means lost work,
        // and so do too many attempts, as they may be someone guessing.
        if (refusal is ConflictException || refusal is TooManyAttemptsException) {
            log.warn("Refused with {} {}: {}", status.value(), codes, refusal.message)
        } else {
            log.info("Refused with {} {}: {}", status.value(), codes, refusal.message)
        }
        return ProblemDetail.forStatusAndDetail(status, refusal.message).apply {
            title = refusal.title()
            // The codes are what the front reads to tell one refusal from another, and to flag each field of a form.
            setProperty("errors", codes)
        }
    }

    @ExceptionHandler
    fun handle(unexpected: Exception): ProblemDetail {
        log.error("Unexpected error", unexpected)
        // The cause stays in the logs: it may reveal the inside of the application.
        return ProblemDetail
            .forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Something went wrong on our side. Please try again.")
            .apply { title = "Unexpected error" }
    }

    private fun DomainException.status(): HttpStatus =
        when (this) {
            is RejectedException -> HttpStatus.BAD_REQUEST
            is NotFoundException -> HttpStatus.NOT_FOUND
            is ConflictException -> HttpStatus.CONFLICT
            is TooManyAttemptsException -> HttpStatus.TOO_MANY_REQUESTS
        }

    // EVENT_NOT_FOUND reads "Event not found"; several refusals at once share a generic title.
    private fun DomainException.title(): String =
        reasons
            .singleOrNull()
            ?.code
            ?.replace('_', ' ')
            ?.lowercase()
            ?.replaceFirstChar { it.uppercase() }
            ?: "Request rejected"

    private companion object {
        val log = LoggerFactory.getLogger(DomainExceptionHandler::class.java)
    }
}
