package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.StartLendingCups
import com.massbath.eventcashregister.application.preparation.StopLendingCups
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/events/{eventId}/cup-lending")
class CupLendingController(
    private val startLendingCups: StartLendingCups,
    private val stopLendingCups: StopLendingCups,
) {
    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun start(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ) {
        startLendingCups(session.association, EventId(eventId))
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun stop(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ) {
        stopLendingCups(session.association, EventId(eventId))
    }
}
