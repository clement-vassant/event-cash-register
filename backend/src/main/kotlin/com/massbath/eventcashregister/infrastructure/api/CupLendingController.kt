package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.StartLendingCups
import com.massbath.eventcashregister.application.preparation.StopLendingCups
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/events/{eventId}/cup-lending")
class CupLendingController(
    private val startLendingCups: StartLendingCups,
    private val stopLendingCups: StopLendingCups,
) {
    @PutMapping
    fun start(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ): ResponseEntity<Unit> {
        startLendingCups(session.association, EventId(eventId))
        return ResponseEntity.noContent().build()
    }

    @DeleteMapping
    fun stop(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ): ResponseEntity<Unit> {
        stopLendingCups(session.association, EventId(eventId))
        return ResponseEntity.noContent().build()
    }
}
