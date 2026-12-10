package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonInclude
import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.preparation.ListTheSales
import com.massbath.eventcashregister.application.preparation.ListedSaleLineView
import com.massbath.eventcashregister.application.preparation.ListedSaleView
import com.massbath.eventcashregister.application.preparation.SalesView
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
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
    // Left out, rather than null, for a paid sale.
    @get:JsonInclude(JsonInclude.Include.NON_NULL) val cancelledAt: Instant?,
)

data class ListedSaleLineResponse(
    val name: String,
    val quantity: Int,
)

@RestController
@RequestMapping("/api/events/{eventId}/sales")
class SalesController(
    private val listTheSales: ListTheSales,
) {
    @GetMapping
    fun list(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ): SalesResponse = listTheSales(session.association, EventId(eventId)).toResponse(eventId)

    private fun SalesView.toResponse(eventId: UUID): SalesResponse =
        SalesResponse(
            sales = sales.map { it.toResponse() },
            links = SelfLink(linkTo(SalesController::list, eventId)),
        )

    private fun ListedSaleView.toResponse(): ListedSaleResponse =
        ListedSaleResponse(id, paidAt, paymentMethod, totalCents, lines.map { it.toResponse() }, cups, cancelledAt)

    private fun ListedSaleLineView.toResponse(): ListedSaleLineResponse = ListedSaleLineResponse(name, quantity)
}
