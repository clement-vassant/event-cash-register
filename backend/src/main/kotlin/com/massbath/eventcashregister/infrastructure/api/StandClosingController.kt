package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.CloseTheStand
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/events/{eventId}/closing")
class StandClosingController(
    private val closeTheStand: CloseTheStand,
) {
    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun close(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ) {
        closeTheStand(session.association, EventId(eventId))
    }
}
