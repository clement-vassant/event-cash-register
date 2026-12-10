package com.massbath.eventcashregister.domain.report

import com.massbath.eventcashregister.domain.cupreturn.CupReturns
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.event.ClosedEvent
import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.QuantitySold
import com.massbath.eventcashregister.domain.sale.Sales
import org.jmolecules.ddd.annotation.ValueObject

/**
 * What the stand of an event took, to count its cash box: provisional while the stand is open, final once it is closed.
 * Computed from the sales each time it is read, never stored.
 */
@ValueObject
@ConsistentCopyVisibility
data class EventReport private constructor(
    val isProvisional: Boolean,
    val salesCount: Int,
    val totalPaid: Money,
    val paidInCash: Money,
    val paidByCard: Money,
    // The cash float plus the sales paid in cash, less the cup deposits refunded, always in cash: the cash box should hold it
    // once the stand is closed.
    val expectedCash: Money,
    // Every item of the menu, in its order, sold or not.
    val lines: List<ReportLine>,
    val lendsCups: Boolean,
    val cupsLent: CupCount,
    val cupDepositsPaid: Money,
    val cupsReturned: CupCount,
    val cupDepositsRefunded: Money,
    val cancelledSalesCount: Int,
    val cancelledSalesTotal: Money,
) {
    val itemsTotal: Money get() = lines.fold(Money.ofCents(0)) { total, line -> total + line.amount }

    val cupsNotReturned: Int get() = cupsLent.leftAfter(cupsReturned)

    companion object {
        fun of(
            event: Event,
            sales: Sales,
            cupReturns: CupReturns,
        ): EventReport =
            // Exhaustive on purpose: each new state of the event will have to say whether it has a report.
            when (event) {
                is EventInPreparation -> throw EventNotOpen()
                is OpenEvent -> of(event, sales, cupReturns, isProvisional = true)
                is ClosedEvent -> of(event, sales, cupReturns, isProvisional = false)
            }

        private fun of(
            event: Event,
            sales: Sales,
            cupReturns: CupReturns,
            isProvisional: Boolean,
        ): EventReport =
            EventReport(
                isProvisional = isProvisional,
                salesCount = sales.paidCount,
                totalPaid = sales.totalPaid,
                paidInCash = sales.paidBy(PaymentMethod.CASH),
                paidByCard = sales.paidBy(PaymentMethod.CARD),
                expectedCash = event.cashFloat + sales.paidBy(PaymentMethod.CASH) - cupReturns.cupDepositsRefunded,
                lines =
                    event.menu.items.values
                        .map { item -> ReportLine.of(item.name, sales) },
                lendsCups = event.cupDeposit.lendsCups(),
                cupsLent = sales.cupsLent,
                cupDepositsPaid = sales.cupDepositsPaid,
                cupsReturned = cupReturns.cupsReturned,
                cupDepositsRefunded = cupReturns.cupDepositsRefunded,
                cancelledSalesCount = sales.cancelledCount,
                cancelledSalesTotal = sales.cancelledTotal,
            )
    }
}

/** An item of the menu, with how many times it was sold and what it took. */
@ValueObject
@ConsistentCopyVisibility
data class ReportLine private constructor(
    val name: MenuItemName,
    val quantitySold: QuantitySold,
    val amount: Money,
) {
    companion object {
        internal fun of(
            name: MenuItemName,
            sales: Sales,
        ): ReportLine = ReportLine(name, sales.quantitySoldOf(name), sales.amountSoldOf(name))
    }
}
