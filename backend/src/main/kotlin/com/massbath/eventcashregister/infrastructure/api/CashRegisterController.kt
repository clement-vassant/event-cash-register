package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.checkout.CashRegisterItemView
import com.massbath.eventcashregister.application.checkout.CashRegisterView
import com.massbath.eventcashregister.application.checkout.EnterTheCashRegister
import com.massbath.eventcashregister.application.checkout.OrderView
import com.massbath.eventcashregister.application.checkout.ShowTheCashRegister
import com.massbath.eventcashregister.application.checkout.TakeAnOrder
import com.massbath.eventcashregister.domain.event.CashRegisterAction
import com.massbath.eventcashregister.infrastructure.api.hateoas.Link
import com.massbath.eventcashregister.infrastructure.api.hateoas.Links
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.api.hateoas.links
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
    val lendsCups: Boolean,
    val cupDepositCents: Long,
    @get:JsonProperty("_links") val links: Links,
)

data class TakeAnOrderBody(
    val quantities: Map<UUID, Int>,
    val cups: Int,
)

data class OrderResponse(
    val lines: List<OrderLineResponse>,
    val cups: Int,
    val cupDepositCents: Long,
    val cupDepositTotalCents: Long,
    val totalCents: Long,
)

data class OrderLineResponse(
    val menuItemId: UUID,
    val name: String,
    val priceCents: Long,
    val quantity: Int,
    val amountCents: Long,
)

data class CashRegisterItemResponse(
    val id: UUID,
    val name: String,
    val priceCents: Long,
)

@RestController
@RequestMapping(SecurityConfiguration.CASH_REGISTERS)
class CashRegisterController(
    private val enterTheCashRegister: EnterTheCashRegister,
    private val showTheCashRegister: ShowTheCashRegister,
    private val takeAnOrder: TakeAnOrder,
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
    ): CashRegisterResponse = showTheCashRegister(eventId).toResponse(eventId)

    // A computation without effect, posted because its input is a body: nothing is recorded.
    @PostMapping("/{eventId}/order-total")
    fun takeAnOrder(
        @PathVariable eventId: UUID,
        @RequestBody body: TakeAnOrderBody,
    ): OrderResponse = takeAnOrder(eventId, body.quantities, body.cups).toResponse()

    private fun OrderView.toResponse(): OrderResponse =
        OrderResponse(
            lines.map { OrderLineResponse(it.menuItemId, it.name, it.priceCents, it.quantity, it.amountCents) },
            cups,
            cupDepositCents,
            cupDepositTotalCents,
            totalCents,
        )

    private fun CashRegisterView.toResponse(eventId: UUID): CashRegisterResponse =
        CashRegisterResponse(
            eventName,
            menu.map { it.toResponse() },
            lendsCups,
            cupDepositCents,
            links(self = null, actions) { it.link(eventId) },
        )

    private fun CashRegisterAction.link(eventId: UUID): Link =
        when (this) {
            CashRegisterAction.TAKE_AN_ORDER -> linkTo(CashRegisterController::takeAnOrder, eventId)
        }

    private fun CashRegisterItemView.toResponse(): CashRegisterItemResponse = CashRegisterItemResponse(id, name, priceCents)

    private companion object {
        val log = LoggerFactory.getLogger(CashRegisterController::class.java)
    }
}
