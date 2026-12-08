package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.OpenTheStand
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/events/{eventId}/opening")
class StandOpeningController(
    private val openTheStand: OpenTheStand,
) {
    @PostMapping
    fun open(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ): ResponseEntity<Unit> {
        openTheStand(session.association, EventId(eventId))
        return ResponseEntity.noContent().build()
    }
}
