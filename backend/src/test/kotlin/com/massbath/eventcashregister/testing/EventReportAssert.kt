package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.application.preparation.EventReportView
import com.massbath.eventcashregister.application.preparation.ReportLineView
import org.assertj.core.api.AbstractAssert

fun assertThat(report: EventReportView): EventReportAssert = EventReportAssert(report)

class EventReportAssert(
    report: EventReportView,
) : AbstractAssert<EventReportAssert, EventReportView>(report, EventReportAssert::class.java) {
    // « Bilan provisoire »: the stand is still open, the report moves with each sale.
    fun isProvisional(): EventReportAssert = check("provisional", actual.provisional, true)

    // « Bilan »: the stand is closed, no sale is recorded or cancelled any more.
    fun isFinal(): EventReportAssert = check("provisional", actual.provisional, false)

    fun countsSales(count: Int): EventReportAssert = check("number of sales", actual.salesCount, count)

    fun hasTotalPaidOfCents(cents: Long): EventReportAssert = check("total paid", actual.totalPaidCents, cents)

    fun hasPaidInCashCents(cents: Long): EventReportAssert = check("total paid in cash", actual.paidInCashCents, cents)

    fun hasPaidByCardCents(cents: Long): EventReportAssert = check("total paid by card", actual.paidByCardCents, cents)

    fun expectsCashOfCents(cents: Long): EventReportAssert = check("cash expected in the cash box", actual.expectedCashCents, cents)

    fun listsItemsInOrder(vararg names: String): EventReportAssert = check("items listed", actual.lines.map { it.name }, names.toList())

    fun lists(
        name: String,
        soldTimes: Int,
        forCents: Long,
    ): EventReportAssert {
        val line =
            actual.lines.find { it.name == name }
                ?: failWithActualExpectedAndMessage(
                    actual.lines.map { it.name },
                    name,
                    "Expected the report to list %s but it lists %s",
                    name,
                    actual.lines,
                )
        val expected = ReportLineView(name, soldTimes, forCents)
        if (line != expected) {
            failWithActualExpectedAndMessage(line, expected, "Expected the report to list %s but it lists %s", expected, line)
        }
        return this
    }

    fun hasItemsTotalOfCents(cents: Long): EventReportAssert = check("total of the items", actual.itemsTotalCents, cents)

    fun lendsCups(): EventReportAssert = check("lending of cups", actual.lendsCups, true)

    fun lendsNoCups(): EventReportAssert = check("lending of cups", actual.lendsCups, false)

    fun hasCupsLent(count: Int): EventReportAssert = check("number of cups lent", actual.cupsLent, count)

    fun hasCupDepositsPaidOfCents(cents: Long): EventReportAssert = check("cup deposits paid", actual.cupDepositsPaidCents, cents)

    fun hasCupsReturned(count: Int): EventReportAssert = check("number of cups returned", actual.cupsReturned, count)

    fun hasCupDepositsRefundedOfCents(cents: Long): EventReportAssert =
        check("cup deposits refunded", actual.cupDepositsRefundedCents, cents)

    fun hasCupsNotReturned(count: Int): EventReportAssert = check("number of cups not returned", actual.cupsNotReturned, count)

    fun countsCancelledSales(
        count: Int,
        totalingCents: Long,
    ): EventReportAssert =
        check("number of cancelled sales", actual.cancelledSalesCount, count)
            .check("total of the cancelled sales", actual.cancelledSalesTotalCents, totalingCents)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): EventReportAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the report %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
