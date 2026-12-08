package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonInclude
import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.checkout.CashRegisterItemView
import com.massbath.eventcashregister.application.checkout.CashRegisterView
import com.massbath.eventcashregister.application.checkout.EnterTheCashRegister
import com.massbath.eventcashregister.application.checkout.EnterTheCashRegisterRequest
import com.massbath.eventcashregister.application.checkout.OrderView
import com.massbath.eventcashregister.application.checkout.PayAnOrderByCard
import com.massbath.eventcashregister.application.checkout.PayAnOrderInCash
import com.massbath.eventcashregister.application.checkout.PayAnOrderRequest
import com.massbath.eventcashregister.application.checkout.SaleView
import com.massbath.eventcashregister.application.checkout.ShowTheCashRegister
import com.massbath.eventcashregister.application.checkout.TakeAnOrder
import com.massbath.eventcashregister.application.checkout.TakeAnOrderRequest
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.stand.OrderSelection
import com.massbath.eventcashregister.domain.stand.StandAction.PAY_AN_ORDER_BY_CARD
import com.massbath.eventcashregister.domain.stand.StandAction.PAY_AN_ORDER_IN_CASH
import com.massbath.eventcashregister.domain.stand.StandAction.TAKE_AN_ORDER
import com.massbath.eventcashregister.domain.stand.VolunteerDevice
import com.massbath.eventcashregister.infrastructure.api.hateoas.Link
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkIf
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.SecurityConfiguration
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

data class EnterTheCashRegisterBody(
    val accessCode: String,
    val deviceId: UUID,
) {
    fun toRequest(eventId: UUID): EnterTheCashRegisterRequest =
        EnterTheCashRegisterRequest(
            EventId(eventId),
            accessCode,
            VolunteerDevice(deviceId),
        )
}

data class VolunteerSessionResponse(
    val token: String,
    val expiresAt: Instant,
)

data class CashRegisterResponse(
    val eventName: String,
    val menu: List<CashRegisterItemResponse>,
    val lendsCups: Boolean,
    val cupDepositCents: Long,
    @get:JsonProperty("_links") val links: CashRegisterLinks,
)

// An action the stand does not offer has no link: the relation is left out, never null.
@JsonInclude(JsonInclude.Include.NON_NULL)
data class CashRegisterLinks(
    val takeAnOrder: Link?,
)

data class TakeAnOrderBody(
    val quantities: Map<UUID, Int>,
    val cups: Int,
) {
    fun toRequest(eventId: UUID): TakeAnOrderRequest =
        TakeAnOrderRequest(
            EventId(eventId),
            OrderSelection.create(quantities.mapKeys { (id, _) -> MenuItemId(id) }, cups),
        )
}

data class OrderResponse(
    val lines: List<OrderLineResponse>,
    val cups: Int,
    val cupDepositCents: Long,
    val cupDepositTotalCents: Long,
    val totalCents: Long,
    @get:JsonProperty("_links") val links: OrderLinks,
)

@JsonInclude(JsonInclude.Include.NON_NULL)
data class OrderLinks(
    val payAnOrderInCash: Link?,
    val payAnOrderByCard: Link?,
)

data class PayAnOrderBody(
    val saleId: UUID,
    val quantities: Map<UUID, Int>,
    val cups: Int,
) {
    fun toRequest(eventId: UUID): PayAnOrderRequest =
        PayAnOrderRequest(
            EventId(eventId),
            SaleId(saleId),
            OrderSelection.create(quantities.mapKeys { (id, _) -> MenuItemId(id) }, cups),
        )
}

data class SaleResponse(
    val id: UUID,
    val totalCents: Long,
    val paymentMethod: PaymentMethod,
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
    private val payAnOrderInCash: PayAnOrderInCash,
    private val payAnOrderByCard: PayAnOrderByCard,
) {
    @PostMapping("/{eventId}/session")
    fun enter(
        @PathVariable eventId: UUID,
        @RequestBody body: EnterTheCashRegisterBody,
    ): VolunteerSessionResponse {
        val session = enterTheCashRegister(body.toRequest(eventId))
        log.info("Volunteer entered the cash register of event {}, session until {}", eventId, session.expiresAt)
        return VolunteerSessionResponse(session.token, session.expiresAt)
    }

    @GetMapping("/{eventId}")
    fun show(
        @PathVariable eventId: UUID,
    ): CashRegisterResponse = showTheCashRegister(EventId(eventId)).toResponse(eventId)

    // A computation without effect, posted because its input is a body: nothing is recorded.
    @PostMapping("/{eventId}/order-total")
    fun takeAnOrder(
        @PathVariable eventId: UUID,
        @RequestBody body: TakeAnOrderBody,
    ): OrderResponse = takeAnOrder(body.toRequest(eventId)).toResponse(eventId)

    // Paying the same sale id again answers the same sale: the phone retries when the first answer was lost.
    @PostMapping("/{eventId}/sales/cash")
    @ResponseStatus(HttpStatus.CREATED)
    fun payAnOrderInCash(
        @PathVariable eventId: UUID,
        @RequestBody body: PayAnOrderBody,
    ): SaleResponse = payAnOrderInCash(body.toRequest(eventId)).toPaidResponse(eventId)

    @PostMapping("/{eventId}/sales/card")
    @ResponseStatus(HttpStatus.CREATED)
    fun payAnOrderByCard(
        @PathVariable eventId: UUID,
        @RequestBody body: PayAnOrderBody,
    ): SaleResponse = payAnOrderByCard(body.toRequest(eventId)).toPaidResponse(eventId)

    private fun SaleView.toPaidResponse(eventId: UUID): SaleResponse {
        log.info("Order paid by {} for event {}: sale {}", paymentMethod, eventId, id)
        return SaleResponse(id, totalCents, paymentMethod)
    }

    private fun OrderView.toResponse(eventId: UUID): OrderResponse =
        OrderResponse(
            lines.map { OrderLineResponse(it.menuItemId, it.name, it.priceCents, it.quantity, it.amountCents) },
            cups,
            cupDepositCents,
            cupDepositTotalCents,
            totalCents,
            OrderLinks(
                payAnOrderInCash = actions.linkIf(PAY_AN_ORDER_IN_CASH) { linkTo(CashRegisterController::payAnOrderInCash, eventId) },
                payAnOrderByCard = actions.linkIf(PAY_AN_ORDER_BY_CARD) { linkTo(CashRegisterController::payAnOrderByCard, eventId) },
            ),
        )

    private fun CashRegisterView.toResponse(eventId: UUID): CashRegisterResponse =
        CashRegisterResponse(
            eventName,
            menu.map { it.toResponse() },
            lendsCups,
            cupDepositCents,
            CashRegisterLinks(
                takeAnOrder = actions.linkIf(TAKE_AN_ORDER) { linkTo(CashRegisterController::takeAnOrder, eventId) },
            ),
        )

    private fun CashRegisterItemView.toResponse(): CashRegisterItemResponse = CashRegisterItemResponse(id, name, priceCents)

    private companion object {
        val log = LoggerFactory.getLogger(CashRegisterController::class.java)
    }
}
