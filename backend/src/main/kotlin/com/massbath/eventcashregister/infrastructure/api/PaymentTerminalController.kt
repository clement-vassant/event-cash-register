package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.SetThePaymentTerminal
import com.massbath.eventcashregister.application.preparation.SetThePaymentTerminalRequest
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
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

data class PaymentTerminalBody(
    val paymentTerminal: PaymentTerminal,
)

@RestController
@RequestMapping("/api/events/{eventId}/payment-terminal")
class PaymentTerminalController(
    private val setThePaymentTerminal: SetThePaymentTerminal,
) {
    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun set(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @RequestBody body: PaymentTerminalBody,
    ) {
        setThePaymentTerminal(session.association, SetThePaymentTerminalRequest(EventId(eventId), body.paymentTerminal))
    }
}
