package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.preparation.CancelASaleAfterwards
import com.massbath.eventcashregister.application.preparation.ListTheSales
import com.massbath.eventcashregister.application.preparation.ListedSaleLineView
import com.massbath.eventcashregister.application.preparation.ListedSaleView
import com.massbath.eventcashregister.application.preparation.SalesView
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.SaleAction.CANCEL_A_SALE_AFTERWARDS
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.infrastructure.api.hateoas.Link
import com.massbath.eventcashregister.infrastructure.api.hateoas.ifPresent
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.association
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

data class SalesResponse(
    val sales: List<ListedSaleResponse>,
    @get:JsonProperty("_links") val links: SelfLink,
)

data class ListedSaleResponse(
    val id: UUID,
    val paidAt: Instant,
    val paymentMethod: PaymentMethod,
    val totalCents: Long,
    val lines: List<ListedSaleLineResponse>,
    val cups: Int,
    val cancelledAt: Instant?,
    @get:JsonProperty("_links") val links: ListedSaleLinks,
)

data class ListedSaleLinks(
    val cancelASaleAfterwards: Link?,
)

data class ListedSaleLineResponse(
    val name: String,
    val quantity: Int,
)

@RestController
@RequestMapping("/api/events/{eventId}/sales")
class SalesController(
    private val listTheSales: ListTheSales,
    private val cancelASaleAfterwards: CancelASaleAfterwards,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @GetMapping
    fun list(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ): SalesResponse = listTheSales(session.association, EventId(eventId)).toResponse(eventId)

    @PutMapping("/{saleId}/cancellation")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun cancelAfterwards(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
        @PathVariable saleId: UUID,
    ) {
        cancelASaleAfterwards(session.association, EventId(eventId), SaleId(saleId))
        log.info("Sale {} of event {} cancelled afterwards by the organizer", saleId, eventId)
    }

    private fun SalesView.toResponse(eventId: UUID): SalesResponse =
        SalesResponse(
            sales = sales.map { it.toResponse(eventId) },
            links = SelfLink(linkTo(SalesController::list, eventId)),
        )

    private fun ListedSaleView.toResponse(eventId: UUID): ListedSaleResponse =
        ListedSaleResponse(
            id,
            paidAt,
            paymentMethod,
            totalCents,
            lines.map { it.toResponse() },
            cups,
            cancelledAt,
            ListedSaleLinks(
                cancelASaleAfterwards =
                    actions.ifPresent(CANCEL_A_SALE_AFTERWARDS) { linkTo(SalesController::cancelAfterwards, eventId, id) },
            ),
        )

    private fun ListedSaleLineView.toResponse(): ListedSaleLineResponse = ListedSaleLineResponse(name, quantity)
}
