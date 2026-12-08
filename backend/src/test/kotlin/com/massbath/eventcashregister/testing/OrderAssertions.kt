package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.application.checkout.OrderLineView
import com.massbath.eventcashregister.application.checkout.OrderView
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.stand.StandAction
import org.assertj.core.api.AbstractAssert
import java.util.UUID

fun assertThat(order: OrderView): OrderViewAssert = OrderViewAssert(order)

class OrderViewAssert(
    order: OrderView,
) : AbstractAssert<OrderViewAssert, OrderView>(order, OrderViewAssert::class.java) {
    /** The lines of the order are the lines of these items, in this order. */
    fun holdsLinesInOrder(ids: List<MenuItemId>): OrderViewAssert {
        val expected = ids.map { it.value }
        if (lineIds() != expected) {
            failWithActualExpectedAndMessage(
                lineIds(),
                expected,
                "Expected the order to hold the lines of the items %s, in this order, but it holds %s",
                expected,
                actual.lines,
            )
        }
        return this
    }

    fun holdsOnly(id: MenuItemId): OrderLineAssert = holdsLinesInOrder(listOf(id)).holds(id)

    fun isEmpty(): OrderViewAssert = holdsLinesInOrder(emptyList())

    fun holds(id: MenuItemId): OrderLineAssert {
        val line =
            actual.lines.find { it.menuItemId == id.value }
                ?: failWithActualExpectedAndMessage(
                    lineIds(),
                    id.value,
                    "Expected the order to hold a line of the item %s but it holds %s",
                    id.value,
                    actual.lines,
                )
        return OrderLineAssert(line as OrderLineView)
    }

    fun hasCups(count: Int): OrderViewAssert = check("number of cups", actual.cups, count)

    fun hasNoCups(): OrderViewAssert = hasCups(0)

    fun hasCupDepositOfCents(cents: Long): OrderViewAssert = check("cup deposit", actual.cupDepositCents, cents)

    fun hasCupDepositTotalOfCents(cents: Long): OrderViewAssert = check("total of the cup deposit", actual.cupDepositTotalCents, cents)

    fun totalsCents(cents: Long): OrderViewAssert = check("total", actual.totalCents, cents)

    /** What the volunteer can do with the order: exactly these actions. */
    fun offers(vararg actions: StandAction): OrderViewAssert = check("actions", actual.actions, actions.toSet())

    fun offersNoAction(): OrderViewAssert = offers()

    private fun lineIds(): List<UUID> = actual.lines.map { it.menuItemId }

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): OrderViewAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the %s of the order to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

class OrderLineAssert(
    line: OrderLineView,
) : AbstractAssert<OrderLineAssert, OrderLineView>(line, OrderLineAssert::class.java) {
    fun named(name: String): OrderLineAssert = check("name", actual.name, name)

    fun pricedAtCents(cents: Long): OrderLineAssert = check("price", actual.priceCents, cents)

    fun times(quantity: Int): OrderLineAssert = check("quantity", actual.quantity, quantity)

    fun amountingToCents(cents: Long): OrderLineAssert = check("amount", actual.amountCents, cents)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): OrderLineAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the %s of the line of <%s> to be <%s> but was <%s>",
                property,
                actual.name,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
