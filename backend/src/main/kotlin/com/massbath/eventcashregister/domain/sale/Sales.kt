package com.massbath.eventcashregister.domain.sale

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

/** The sales recorded at the stand of one event, paid and cancelled: what its report adds up. */
@ValueObject
@ConsistentCopyVisibility
data class Sales private constructor(
    private val sales: Set<Sale>,
) {
    // A cancelled sale counts in no total: only the paid ones are added up, the cancelled ones are counted apart.
    private val paid: List<PaidSale> get() = sales.filterIsInstance<PaidSale>()

    private val cancelled: List<CancelledSale> get() = sales.filterIsInstance<CancelledSale>()

    val paidCount: Int get() = paid.size

    val totalPaid: Money get() = paid.addUp { it.total }

    val cupsLent: CupCount get() = paid.fold(CupCount.NONE) { cups, sale -> cups + sale.cups }

    val cupDepositsPaid: Money get() = paid.addUp { it.cupDepositsPaid }

    val cancelledCount: Int get() = cancelled.size

    val cancelledTotal: Money get() = cancelled.addUp { it.total }

    /** Every sale, paid or cancelled, the one paid last first. */
    fun mostRecentFirst(): List<Sale> = sales.sortedByDescending { it.paidAt }

    fun paidBy(paymentMethod: PaymentMethod): Money = paid.filter { it.isPaidBy(paymentMethod) }.addUp { it.total }

    fun quantitySoldOf(item: MenuItemName): QuantitySold = paidLinesOf(item).fold(QuantitySold.NONE) { sold, line -> sold + line.quantity }

    fun amountSoldOf(item: MenuItemName): Money = paidLinesOf(item).addUp { it.amount }

    // The menu is frozen once the stand opens: a sale line names the item of the menu it was paid at.
    private fun paidLinesOf(item: MenuItemName): List<SaleLine> = paid.flatMap { it.lines }.filter { it.isOf(item) }

    private fun <T> List<T>.addUp(amount: (T) -> Money): Money = fold(Money.ofCents(0)) { total, each -> total + amount(each) }

    companion object {
        fun hydrate(sales: Collection<Sale>): Sales = Sales(sales.toSet())
    }
}
