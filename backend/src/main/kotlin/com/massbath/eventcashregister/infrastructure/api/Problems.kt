package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.error.EventChangeError
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import java.util.UUID

internal fun problem(
    status: HttpStatus,
    title: String,
    detail: String,
): ProblemDetail = ProblemDetail.forStatusAndDetail(status, detail).apply { this.title = title }

// The codes are what the front reads to tell one refusal from another.
internal fun ProblemDetail.withErrors(codes: List<String>): ProblemDetail = apply { setProperty("errors", codes) }

internal fun eventNotFound(eventId: UUID): ProblemDetail = problem(HttpStatus.NOT_FOUND, "Event not found", "No event has the id $eventId.")

internal fun EventChangeError.toProblem(eventId: UUID): ProblemDetail =
    when (this) {
        EventNotFound -> eventNotFound(eventId)
        EventChangedMeanwhile ->
            problem(
                HttpStatus.CONFLICT,
                "Event changed meanwhile",
                "Another change of the event was saved after it was read: read it again, then retry.",
            )
    }

internal fun EventChangeError.toCode(): String =
    when (this) {
        EventNotFound -> "EVENT_NOT_FOUND"
        EventChangedMeanwhile -> "EVENT_CHANGED_MEANWHILE"
    }
