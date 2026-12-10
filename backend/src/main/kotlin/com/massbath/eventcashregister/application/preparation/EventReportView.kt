package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.report.EventReport
import com.massbath.eventcashregister.domain.report.ReportLine

data class EventReportView(
    val provisional: Boolean,
    val salesCount: Int,
    val totalPaidCents: Long,
    val paidInCashCents: Long,
    val paidByCardCents: Long,
    val expectedCashCents: Long,
    val lines: List<ReportLineView>,
    val itemsTotalCents: Long,
    val lendsCups: Boolean,
    val cupsLent: Int,
    val cupDepositsPaidCents: Long,
    val cupsReturned: Int,
    val cupDepositsRefundedCents: Long,
    val cupsNotReturned: Int,
    val cancelledSalesCount: Int,
    val cancelledSalesTotalCents: Long,
) {
    companion object {
        fun from(report: EventReport): EventReportView =
            EventReportView(
                provisional = report.isProvisional,
                salesCount = report.salesCount,
                totalPaidCents = report.totalPaid.cents,
                paidInCashCents = report.paidInCash.cents,
                paidByCardCents = report.paidByCard.cents,
                expectedCashCents = report.expectedCash.cents,
                lines = report.lines.map(ReportLineView::from),
                itemsTotalCents = report.itemsTotal.cents,
                lendsCups = report.lendsCups,
                cupsLent = report.cupsLent.value,
                cupDepositsPaidCents = report.cupDepositsPaid.cents,
                cupsReturned = report.cupsReturned.value,
                cupDepositsRefundedCents = report.cupDepositsRefunded.cents,
                cupsNotReturned = report.cupsNotReturned,
                cancelledSalesCount = report.cancelledSalesCount,
                cancelledSalesTotalCents = report.cancelledSalesTotal.cents,
            )
    }
}

data class ReportLineView(
    val name: String,
    val quantitySold: Int,
    val amountCents: Long,
) {
    companion object {
        fun from(line: ReportLine): ReportLineView = ReportLineView(line.name.value, line.quantitySold.value, line.amount.cents)
    }
}
