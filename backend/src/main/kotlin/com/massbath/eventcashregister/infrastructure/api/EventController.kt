package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.PrepareAnEvent
import com.massbath.eventcashregister.application.preparation.PrepareAnEventRequest
import com.massbath.eventcashregister.application.preparation.ShowAnEvent
import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import com.massbath.eventcashregister.domain.error.EventPreparationError
import com.massbath.eventcashregister.domain.error.InvalidVolunteerAccessCode
import com.massbath.eventcashregister.domain.error.NegativeCashFloat
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.net.URI
import java.time.LocalDate
import java.util.UUID

data class PrepareAnEventBody(
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
)

data class PreparedEventResponse(
    val id: UUID,
)

@RestController
@RequestMapping("/api/events")
class EventController(
    private val prepareAnEvent: PrepareAnEvent,
    private val showAnEvent: ShowAnEvent,
) {
    @PostMapping
    fun prepare(
        @RequestBody body: PrepareAnEventBody,
    ): ResponseEntity<Any> =
        prepareAnEvent(PrepareAnEventRequest(body.name, body.date, body.cashFloatCents, body.volunteerAccessCode))
            .fold(
                ifLeft = { errors -> ResponseEntity.of(preparationRefused(errors.map { it.code() })).build() },
                ifRight = { id ->
                    ResponseEntity.created(URI.create("/api/events/${id.value}")).body(PreparedEventResponse(id.value))
                },
            )

    @GetMapping("/{id}")
    fun show(
        @PathVariable id: UUID,
    ): ResponseEntity<Any> =
        showAnEvent(id).fold(
            ifLeft = { ResponseEntity.of(eventNotFound(id)).build() },
            ifRight = { ResponseEntity.ok(it) },
        )

    // The codes let the front show each refusal next to its field.
    private fun preparationRefused(codes: List<String>): ProblemDetail =
        ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "The event cannot be prepared until every listed error is fixed.").apply {
            title = "Event preparation refused"
            setProperty("errors", codes)
        }

    private fun eventNotFound(id: UUID): ProblemDetail =
        ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No event has the id $id.").apply {
            title = "Event not found"
        }

    private fun EventPreparationError.code(): String =
        when (this) {
            EmptyEventName -> "EMPTY_EVENT_NAME"
            EventNameTooLong -> "EVENT_NAME_TOO_LONG"
            NegativeCashFloat -> "NEGATIVE_CASH_FLOAT"
            InvalidVolunteerAccessCode -> "INVALID_VOLUNTEER_ACCESS_CODE"
        }
}
