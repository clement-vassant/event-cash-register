package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.application.checkout.CashRegisterItemView
import com.massbath.eventcashregister.application.checkout.CashRegisterView
import com.massbath.eventcashregister.application.checkout.EnterTheCashRegister
import com.massbath.eventcashregister.application.checkout.ShowTheCashRegister
import com.massbath.eventcashregister.infrastructure.security.SecurityConfiguration
import org.slf4j.LoggerFactory
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

data class EnterTheCashRegisterBody(
    val accessCode: String,
    val deviceId: UUID,
)

data class VolunteerSessionResponse(
    val token: String,
    val expiresAt: Instant,
)

data class CashRegisterResponse(
    val eventName: String,
    val menu: List<CashRegisterItemResponse>,
)

data class CashRegisterItemResponse(
    val id: UUID,
    val name: String,
    val priceCents: Long,
)

// Entry points: the front builds these URLs from the event id of the QR code, and Spring Security guards them.
@RestController
@RequestMapping(SecurityConfiguration.CASH_REGISTERS)
class CashRegisterController(
    private val enterTheCashRegister: EnterTheCashRegister,
    private val showTheCashRegister: ShowTheCashRegister,
) {
    @PostMapping("/{eventId}/session")
    fun enter(
        @PathVariable eventId: UUID,
        @RequestBody body: EnterTheCashRegisterBody,
    ): VolunteerSessionResponse {
        val session = enterTheCashRegister(eventId, body.accessCode, body.deviceId)
        log.info("Volunteer entered the cash register of event {}, session until {}", eventId, session.expiresAt)
        return VolunteerSessionResponse(session.token, session.expiresAt)
    }

    @GetMapping("/{eventId}")
    fun show(
        @PathVariable eventId: UUID,
    ): CashRegisterResponse = showTheCashRegister(eventId).toResponse()

    private fun CashRegisterView.toResponse(): CashRegisterResponse = CashRegisterResponse(eventName, menu.map { it.toResponse() })

    private fun CashRegisterItemView.toResponse(): CashRegisterItemResponse = CashRegisterItemResponse(id, name, priceCents)

    private companion object {
        val log = LoggerFactory.getLogger(CashRegisterController::class.java)
    }
}
