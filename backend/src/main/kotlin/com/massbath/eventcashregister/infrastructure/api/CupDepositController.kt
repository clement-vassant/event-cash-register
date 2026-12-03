package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.preparation.SetTheCupDeposit
import com.massbath.eventcashregister.application.preparation.SetTheCupDepositRequest
import com.massbath.eventcashregister.domain.error.CupDepositError
import com.massbath.eventcashregister.domain.error.EventChangeError
import com.massbath.eventcashregister.domain.error.NegativeCupDeposit
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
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
    ): ResponseEntity<Any> =
        setTheCupDeposit(SetTheCupDepositRequest(eventId, body.cupDepositCents)).fold(
            ifLeft = { error -> ResponseEntity.of(error.problem(eventId).withErrors(listOf(error.code()))).build() },
            ifRight = { ResponseEntity.noContent().build() },
        )

    private fun CupDepositError.problem(eventId: UUID): ProblemDetail =
        when (this) {
            NegativeCupDeposit -> problem(HttpStatus.BAD_REQUEST, "Cup deposit refused", "The cup deposit cannot be negative.")
            is EventChangeError -> toProblem(eventId)
        }

    private fun CupDepositError.code(): String =
        when (this) {
            NegativeCupDeposit -> "NEGATIVE_CUP_DEPOSIT"
            is EventChangeError -> toCode()
        }
}
