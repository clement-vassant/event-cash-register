package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.SetTheCupDeposit
import com.massbath.eventcashregister.application.preparation.SetTheCupDepositRequest
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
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
    fun set(
        @PathVariable eventId: UUID,
        @RequestBody body: CupDepositBody,
    ): ResponseEntity<Unit> {
        setTheCupDeposit(SetTheCupDepositRequest(eventId, body.cupDepositCents))
        return ResponseEntity.noContent().build()
    }
}
