package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleLine
import com.massbath.eventcashregister.infrastructure.persistence.InMemorySaleRepository
import org.assertj.core.api.AbstractAssert
import java.time.Instant

fun assertThat(sales: InMemorySaleRepository): SalesAssert = SalesAssert(sales.all())

/** The sales recorded, as a repository test reads them back. */
fun assertThat(sales: List<Sale>): SalesAssert = SalesAssert(sales)

/** What a repository finds under a sale id: the sale, or none. */
fun assertThatFound(sale: Sale?): FoundSaleAssert = FoundSaleAssert(sale)

class FoundSaleAssert(
    sale: Sale?,
) : AbstractAssert<FoundSaleAssert, Sale?>(sale, FoundSaleAssert::class.java) {
    fun isNoSale(): FoundSaleAssert {
        if (actual != null) failWithMessage("Expected no sale to be found but found %s", actual)
        return this
    }

    fun isTheSale(id: SaleId): SaleAssert {
        val found = actual
        if (found == null || found.id != id) throw failure("Expected the sale %s to be found but found %s", id.value, found)
        return SaleAssert(found)
    }
}

class SalesAssert(
    sales: List<Sale>,
) : AbstractAssert<SalesAssert, List<Sale>>(sales, SalesAssert::class.java) {
    fun hasNoSale(): SalesAssert {
        if (actual.isNotEmpty()) failWithMessage("Expected no sale to be recorded but found %s", actual)
        return this
    }

    /** [id] is the one and only sale recorded. */
    fun hasOnlySale(id: SaleId): SaleAssert {
        if (actual.map { it.id } != listOf(id)) {
            failWithMessage("Expected the sale %s to be the only sale recorded but found %s", id.value, actual)
        }
        return SaleAssert(actual.single())
    }

    fun hasSale(id: SaleId): SaleAssert {
        val sale =
            actual.find { it.id == id }
                ?: failWithActualExpectedAndMessage(
                    actual.map { it.id.value },
                    id.value,
                    "Expected a sale %s to be recorded but found %s",
                    id.value,
                    actual,
                )
        return SaleAssert(sale as Sale)
    }

    /** [id] is recorded, as cancelled. */
    fun hasCancelledSale(id: SaleId): SaleAssert = hasSale(id).isCancelled()

    /** One sale recorded per total, whatever the order they were paid in. */
    fun hasSalesTotalingCents(vararg totals: Long): SalesAssert {
        val actualTotals = actual.map { it.total.cents }.sorted()
        val expectedTotals = totals.sorted()
        if (actualTotals != expectedTotals) {
            failWithActualExpectedAndMessage(
                actualTotals,
                expectedTotals,
                "Expected sales totaling %s cents to be recorded but found sales totaling %s",
                expectedTotals,
                actualTotals,
            )
        }
        return this
    }
}

class SaleAssert(
    sale: Sale,
) : AbstractAssert<SaleAssert, Sale>(sale, SaleAssert::class.java) {
    fun ofEvent(id: EventId): SaleAssert = check("event", actual.eventId, id)

    fun paidBy(method: PaymentMethod): SaleAssert = check("payment method", actual.paymentMethod, method)

    fun paidAt(instant: Instant): SaleAssert = check("time paid at", actual.paidAt, instant)

    fun isCancelled(): SaleAssert {
        if (actual !is CancelledSale) failWithMessage("Expected the sale %s to be cancelled but it is not", actual.id.value)
        return this
    }

    fun isNotCancelled(): SaleAssert {
        val sale = actual
        if (sale is CancelledSale) {
            failWithMessage("Expected the sale %s not to be cancelled but it was cancelled at %s", sale.id.value, sale.cancelledAt)
        }
        return this
    }

    /** The sale is cancelled, and was at [instant]. */
    fun cancelledAt(instant: Instant): SaleAssert = check("time cancelled at", (actual as? CancelledSale)?.cancelledAt, instant)

    /** The lines of the sale are the items of these names, in this order. */
    fun holdsLinesInOrder(vararg names: String): SaleAssert = check("items", actual.lines.map { it.name.value }, names.toList())

    fun holdsNoItem(): SaleAssert = holdsLinesInOrder()

    /** The sale holds [quantity] [name] at the price it was paid at. */
    fun holds(
        name: String,
        priceCents: Long,
        quantity: Int,
    ): SaleAssert {
        val line =
            actual.lines.find { it.name.value == name }
                ?: failWithMessage("Expected the sale %s to hold <%s> but it holds %s", actual.id.value, name, actual.lines)
        val held = (line as SaleLine).let { Triple(it.name.value, it.price.amount.cents, it.quantity.value) }
        return check("line of <$name> (name, price in cents, quantity)", held, Triple(name, priceCents, quantity))
    }

    fun withCups(count: Int): SaleAssert = check("number of cups", actual.cups.value, count)

    fun atCupDepositOfCents(cents: Long): SaleAssert = check("cup deposit", actual.cupDeposit.amount.cents, cents)

    fun totalingCents(cents: Long): SaleAssert = check("total", actual.total.cents, cents)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): SaleAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the %s of the sale %s to be <%s> but was <%s>",
                property,
                actual.id.value,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
