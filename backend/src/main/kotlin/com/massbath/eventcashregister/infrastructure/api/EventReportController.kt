package com.massbath.eventcashregister.infrastructure.api

import com.fasterxml.jackson.annotation.JsonProperty
import com.massbath.eventcashregister.application.preparation.EventReportView
import com.massbath.eventcashregister.application.preparation.ReportLineView
import com.massbath.eventcashregister.application.preparation.ShowTheEventReport
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.infrastructure.api.hateoas.linkTo
import com.massbath.eventcashregister.infrastructure.security.association
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

data class EventReportResponse(
    val provisional: Boolean,
    val salesCount: Int,
    val totalPaidCents: Long,
    val paidInCashCents: Long,
    val paidByCardCents: Long,
    val expectedCashCents: Long,
    val lines: List<ReportLineResponse>,
    val itemsTotalCents: Long,
    val lendsCups: Boolean,
    val cupsLent: Int,
    val cupDepositsPaidCents: Long,
    val cupsReturned: Int,
    val cupDepositsRefundedCents: Long,
    val cupsNotReturned: Int,
    val cancelledSalesCount: Int,
    val cancelledSalesTotalCents: Long,
    @get:JsonProperty("_links") val links: SelfLink,
)

data class ReportLineResponse(
    val name: String,
    val quantitySold: Int,
    val amountCents: Long,
)

@RestController
@RequestMapping("/api/events/{eventId}/report")
class EventReportController(
    private val showTheEventReport: ShowTheEventReport,
) {
    @GetMapping
    fun show(
        @AuthenticationPrincipal session: Jwt,
        @PathVariable eventId: UUID,
    ): EventReportResponse = showTheEventReport(session.association, EventId(eventId)).toResponse(eventId)

    private fun EventReportView.toResponse(eventId: UUID): EventReportResponse =
        EventReportResponse(
            provisional = provisional,
            salesCount = salesCount,
            totalPaidCents = totalPaidCents,
            paidInCashCents = paidInCashCents,
            paidByCardCents = paidByCardCents,
            expectedCashCents = expectedCashCents,
            lines = lines.map { it.toResponse() },
            itemsTotalCents = itemsTotalCents,
            lendsCups = lendsCups,
            cupsLent = cupsLent,
            cupDepositsPaidCents = cupDepositsPaidCents,
            cupsReturned = cupsReturned,
            cupDepositsRefundedCents = cupDepositsRefundedCents,
            cupsNotReturned = cupsNotReturned,
            cancelledSalesCount = cancelledSalesCount,
            cancelledSalesTotalCents = cancelledSalesTotalCents,
            links = SelfLink(linkTo(EventReportController::show, eventId)),
        )

    private fun ReportLineView.toResponse(): ReportLineResponse = ReportLineResponse(name, quantitySold, amountCents)
}
