package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.application.preparation.ListedSaleView
import com.massbath.eventcashregister.application.preparation.SalesView
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.SaleAction
import com.massbath.eventcashregister.domain.sale.SaleId
import org.assertj.core.api.AbstractAssert
import java.time.Instant

/** The sales of an event as the organizer lists them. */
fun assertThat(view: SalesView): SalesViewAssert = SalesViewAssert(view)

class SalesViewAssert(
    view: SalesView,
) : AbstractAssert<SalesViewAssert, SalesView>(view, SalesViewAssert::class.java) {
    fun listsNoSale(): SalesViewAssert = listsInOrder(emptyList())

    /** The sales listed are exactly these, in this order: a list, as Kotlin takes no vararg of a value class. */
    fun listsInOrder(ids: List<SaleId>): SalesViewAssert {
        val listed = actual.sales.map { it.id }
        val expected = ids.map { it.value }
        if (listed !=
            expected
        ) {
            failWithActualExpectedAndMessage(listed, expected, "Expected the sales %s to be listed but found %s", expected, listed)
        }
        return this
    }

    fun hasSale(id: SaleId): ListedSaleAssert {
        val sale =
            actual.sales.find { it.id == id.value }
                ?: throw failure("Expected the sale %s to be listed but found %s", id.value, actual.sales.map { it.id })
        return ListedSaleAssert(sale)
    }
}

class ListedSaleAssert(
    sale: ListedSaleView,
) : AbstractAssert<ListedSaleAssert, ListedSaleView>(sale, ListedSaleAssert::class.java) {
    fun wasPaidAt(instant: Instant): ListedSaleAssert = check("time paid at", actual.paidAt, instant)

    fun isPaidBy(method: PaymentMethod): ListedSaleAssert = check("payment method", actual.paymentMethod, method)

    fun totalsCents(cents: Long): ListedSaleAssert = check("total", actual.totalCents, cents)

    /** The sale holds these items, each with its quantity, in this order. */
    fun holdsInOrder(vararg items: Pair<String, Int>): ListedSaleAssert =
        check("items (name, quantity)", actual.lines.map { it.name to it.quantity }, items.toList())

    fun withCups(count: Int): ListedSaleAssert = check("number of cups", actual.cups, count)

    fun isNotCancelled(): ListedSaleAssert = check("time cancelled at", actual.cancelledAt, null)

    fun isCancelledAt(instant: Instant): ListedSaleAssert = check("time cancelled at", actual.cancelledAt, instant)

    fun offersToCancelItAfterwards(): ListedSaleAssert {
        if (SaleAction.CANCEL_A_SALE_AFTERWARDS !in actual.actions) {
            failWithMessage("Expected the sale %s to be offered to cancel afterwards, but it offers %s", actual.id, actual.actions)
        }
        return this
    }

    fun offersNothing(): ListedSaleAssert = check("actions", actual.actions, emptySet<SaleAction>())

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): ListedSaleAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the %s of the sale %s to be <%s> but was <%s>",
                property,
                actual.id,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
