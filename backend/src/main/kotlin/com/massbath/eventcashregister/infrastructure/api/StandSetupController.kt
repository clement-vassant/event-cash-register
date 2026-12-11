package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.CopyAStandSetup
import com.massbath.eventcashregister.application.preparation.CopyAStandSetupRequest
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
@RequestMapping("/api/events/{eventId}/stand-setup")
class StandSetupController(
    private val copyAStandSetup: CopyAStandSetup,
) {
    // POST rather than PUT: the same copy sent again is refused, the menu being no longer empty.
    @PostMapping("/copied-from/{copiedFromId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun copy(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @PathVariable copiedFromId: UUID,
    ) {
        copyAStandSetup(session.association, CopyAStandSetupRequest(EventId(eventId), EventId(copiedFromId)))
    }
}
