package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonInclude
import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.checkout.CancelASale
import com.massbath.eventcashregister.application.checkout.CashRegisterItemView
import com.massbath.eventcashregister.application.checkout.CashRegisterView
import com.massbath.eventcashregister.application.checkout.CupReturnView
import com.massbath.eventcashregister.application.checkout.EnterTheCashRegister
import com.massbath.eventcashregister.application.checkout.OrderView
import com.massbath.eventcashregister.application.checkout.PayAnOrderByCard
import com.massbath.eventcashregister.application.checkout.PayAnOrderInCash
import com.massbath.eventcashregister.application.checkout.PayAnOrderRequest
import com.massbath.eventcashregister.application.checkout.ReturnCups
import com.massbath.eventcashregister.application.checkout.ReturnCupsRequest
import com.massbath.eventcashregister.application.checkout.SaleView
import com.massbath.eventcashregister.application.checkout.ShowTheCashRegister
import com.massbath.eventcashregister.application.checkout.TakeAnOrder
import com.massbath.eventcashregister.application.checkout.TakeAnOrderRequest
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.SaleAction.CANCEL_A_SALE
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.stand.OrderSelection
import com.massbath.eventcashregister.domain.stand.StandAction.PAY_AN_ORDER_BY_CARD
import com.massbath.eventcashregister.domain.stand.StandAction.PAY_AN_ORDER_IN_CASH
import com.massbath.eventcashregister.domain.stand.StandAction.RETURN_CUPS
import com.massbath.eventcashregister.domain.stand.StandAction.TAKE_AN_ORDER
import com.massbath.eventcashregister.infrastructure.api.hateoas.Link
import com.massbath.eventcashregister.infrastructure.api.hateoas.ifPresent
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.SecurityConfiguration
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

data class EnterTheCashRegisterBody(
    val accessCode: String,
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
    @get:JsonProperty("_links") val links: CashRegisterLinks,
)

@JsonInclude(JsonInclude.Include.NON_NULL)
data class CashRegisterLinks(
    val takeAnOrder: Link?,
    val returnCups: Link?,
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
    @get:JsonProperty("_links") val links: SaleLinks,
)

@JsonInclude(JsonInclude.Include.NON_NULL)
data class SaleLinks(
    val cancelASale: Link?,
)

data class ReturnCupsBody(
    val cupReturnId: UUID,
    val cups: Int,
) {
    fun toRequest(eventId: UUID): ReturnCupsRequest =
        ReturnCupsRequest(EventId(eventId), CupReturnId(cupReturnId), ReturnedCups.create(cups))
}

data class CupReturnResponse(
    val id: UUID,
    val cups: Int,
    val refundCents: Long,
    @get:JsonProperty("_links") val links: CupReturnLinks,
)

// A cup return offers no action yet: its links are an empty object, as for a cancelled sale.
class CupReturnLinks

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
    private val cancelASale: CancelASale,
    private val returnCups: ReturnCups,
) {
    @PostMapping("/{eventId}/session")
    fun enter(
        @PathVariable eventId: UUID,
        @RequestBody body: EnterTheCashRegisterBody,
    ): VolunteerSessionResponse {
        val session = enterTheCashRegister(EventId(eventId), body.accessCode)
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

    // Cancelling a sale again answers the same cancelled sale: the phone retries when the first answer was lost.
    @PutMapping("/{eventId}/sales/{saleId}/cancellation")
    fun cancelASale(
        @PathVariable eventId: UUID,
        @PathVariable saleId: UUID,
    ): SaleResponse {
        val sale = cancelASale(EventId(eventId), SaleId(saleId))
        log.info("Sale {} of event {} cancelled", saleId, eventId)
        return sale.toResponse(eventId)
    }

    // Refunding under the same cup return id again answers the same cup return: the phone retries when the first answer was lost.
    @PostMapping("/{eventId}/cup-returns")
    @ResponseStatus(HttpStatus.CREATED)
    fun returnCups(
        @PathVariable eventId: UUID,
        @RequestBody body: ReturnCupsBody,
    ): CupReturnResponse {
        val cupReturn = returnCups(body.toRequest(eventId))
        log.info("Cups returned for event {}: cup return {}", eventId, cupReturn.id)
        return cupReturn.toResponse()
    }

    private fun CupReturnView.toResponse(): CupReturnResponse = CupReturnResponse(id, cups, refundCents, CupReturnLinks())

    private fun SaleView.toPaidResponse(eventId: UUID): SaleResponse {
        log.info("Order paid by {} for event {}: sale {}", paymentMethod, eventId, id)
        return toResponse(eventId)
    }

    private fun SaleView.toResponse(eventId: UUID): SaleResponse =
        SaleResponse(
            id,
            totalCents,
            paymentMethod,
            SaleLinks(
                cancelASale = actions.ifPresent(CANCEL_A_SALE) { linkTo(CashRegisterController::cancelASale, eventId, id) },
            ),
        )

    private fun OrderView.toResponse(eventId: UUID): OrderResponse =
        OrderResponse(
            lines.map { OrderLineResponse(it.menuItemId, it.name, it.priceCents, it.quantity, it.amountCents) },
            cups,
            cupDepositCents,
            cupDepositTotalCents,
            totalCents,
            OrderLinks(
                payAnOrderInCash = actions.ifPresent(PAY_AN_ORDER_IN_CASH) { linkTo(CashRegisterController::payAnOrderInCash, eventId) },
                payAnOrderByCard = actions.ifPresent(PAY_AN_ORDER_BY_CARD) { linkTo(CashRegisterController::payAnOrderByCard, eventId) },
            ),
        )

    private fun CashRegisterView.toResponse(eventId: UUID): CashRegisterResponse =
        CashRegisterResponse(
            eventName,
            menu.map { it.toResponse() },
            lendsCups,
            cupDepositCents,
            CashRegisterLinks(
                takeAnOrder = actions.ifPresent(TAKE_AN_ORDER) { linkTo(CashRegisterController::takeAnOrder, eventId) },
                returnCups = actions.ifPresent(RETURN_CUPS) { linkTo(CashRegisterController::returnCups, eventId) },
            ),
        )

    private fun CashRegisterItemView.toResponse(): CashRegisterItemResponse = CashRegisterItemResponse(id, name, priceCents)

    private companion object {
        val log = LoggerFactory.getLogger(CashRegisterController::class.java)
    }
}
