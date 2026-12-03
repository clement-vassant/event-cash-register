package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.error.ConflictException
import com.massbath.eventcashregister.domain.error.DomainException
import com.massbath.eventcashregister.domain.error.NotFoundException
import com.massbath.eventcashregister.domain.error.RejectedException
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

/** The single place where a refusal of the domain becomes an HTTP answer: the category gives the status. */
@RestControllerAdvice
class DomainExceptionHandler {
    @ExceptionHandler
    fun handle(refusal: DomainException): ProblemDetail =
        ProblemDetail.forStatusAndDetail(refusal.status(), refusal.message).apply {
            title = refusal.title()
            // The codes are what the front reads to tell one refusal from another, and to flag each field of a form.
            setProperty("errors", refusal.reasons.map { it.code })
        }

    private fun DomainException.status(): HttpStatus =
        when (this) {
            is RejectedException -> HttpStatus.BAD_REQUEST
            is NotFoundException -> HttpStatus.NOT_FOUND
            is ConflictException -> HttpStatus.CONFLICT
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
}
