package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.SetTheCupDeposit
import com.massbath.eventcashregister.application.preparation.SetTheCupDepositRequest
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

data class CupDepositBody(
    val cupDepositCents: Long,
)

@RestController
@RequestMapping("/api/events/{eventId}/cup-deposit")
class CupDepositController(
    private val setTheCupDeposit: SetTheCupDeposit,
) {
    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun set(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @RequestBody body: CupDepositBody,
    ) {
        setTheCupDeposit(session.association, SetTheCupDepositRequest(EventId(eventId), Money.ofCents(body.cupDepositCents)))
    }
}
