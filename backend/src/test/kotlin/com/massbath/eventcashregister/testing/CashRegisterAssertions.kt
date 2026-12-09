package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.application.checkout.CashRegisterItemView
import com.massbath.eventcashregister.application.checkout.CashRegisterView
import com.massbath.eventcashregister.application.checkout.VolunteerSession
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.stand.StandAction
import com.massbath.eventcashregister.infrastructure.security.InMemoryVolunteerSessions
import org.assertj.core.api.AbstractAssert
import java.util.UUID

fun assertThat(sessions: InMemoryVolunteerSessions): VolunteerSessionsAssert = VolunteerSessionsAssert(sessions)

class VolunteerSessionsAssert(
    sessions: InMemoryVolunteerSessions,
) : AbstractAssert<VolunteerSessionsAssert, InMemoryVolunteerSessions>(sessions, VolunteerSessionsAssert::class.java) {
    fun hasOpenedNoSession(): VolunteerSessionsAssert {
        if (actual.all().isNotEmpty()) failWithMessage("Expected no volunteer session to be opened but found %s", actual.all())
        return this
    }

    /** The volunteer holding [session] is in the cash register of [forTheCashRegisterOf]. */
    fun hasOpened(
        session: VolunteerSession,
        forTheCashRegisterOf: EventId,
    ): VolunteerSessionsAssert {
        val opened = actual.openedFor(forTheCashRegisterOf)
        if (session !in opened) {
            failWithMessage(
                "Expected %s to be a session opened for the cash register of the event %s, whose sessions are %s",
                session,
                forTheCashRegisterOf.value,
                opened,
            )
        }
        return this
    }

    fun hasOpenedSessionsFor(
        event: EventId,
        count: Int,
    ): VolunteerSessionsAssert {
        val opened = actual.openedFor(event)
        if (opened.size != count) {
            failWithActualExpectedAndMessage(
                opened.size,
                count,
                "Expected %s volunteer sessions for the cash register of the event %s but found %s",
                count,
                event.value,
                opened,
            )
        }
        return this
    }
}

fun assertThat(view: CashRegisterView): CashRegisterViewAssert = CashRegisterViewAssert(view)

class CashRegisterViewAssert(
    view: CashRegisterView,
) : AbstractAssert<CashRegisterViewAssert, CashRegisterView>(view, CashRegisterViewAssert::class.java) {
    fun isNamed(name: String): CashRegisterViewAssert {
        if (actual.eventName != name) {
            failWithActualExpectedAndMessage(
                actual.eventName,
                name,
                "Expected the cash register of <%s> but it is the one of <%s>",
                name,
                actual.eventName,
            )
        }
        return this
    }

    fun hasMenuItemsInOrder(ids: List<MenuItemId>): CashRegisterViewAssert {
        val expected = ids.map { it.value }
        if (menuItemIds() != expected) {
            failWithActualExpectedAndMessage(
                menuItemIds(),
                expected,
                "Expected the cash register to show the items %s, in this order, but it shows %s",
                expected,
                actual.menu,
            )
        }
        return this
    }

    fun hasMenuItem(id: MenuItemId): CashRegisterItemAssert {
        val item =
            actual.menu.find { it.id == id.value }
                ?: failWithActualExpectedAndMessage(
                    menuItemIds(),
                    id.value,
                    "Expected the cash register to show the item %s but it shows %s",
                    id.value,
                    actual.menu,
                )
        return CashRegisterItemAssert(item as CashRegisterItemView)
    }

    fun lendsCups(): CashRegisterViewAssert = check("lending of cups", actual.lendsCups, true)

    fun doesNotLendCups(): CashRegisterViewAssert = check("lending of cups", actual.lendsCups, false)

    fun hasCupDepositOfCents(cents: Long): CashRegisterViewAssert = check("cup deposit", actual.cupDepositCents, cents)

    fun offersToTakeAnOrder(): CashRegisterViewAssert = check("actions", actual.actions, setOf(StandAction.TAKE_AN_ORDER))

    /** What the cash register of a stand that lends cups offers, and nothing else. */
    fun offersToTakeAnOrderAndToReturnCups(): CashRegisterViewAssert =
        check("actions", actual.actions, setOf(StandAction.TAKE_AN_ORDER, StandAction.RETURN_CUPS))

    fun doesNotOfferToReturnCups(): CashRegisterViewAssert {
        if (StandAction.RETURN_CUPS in actual.actions) {
            failWithMessage("Expected the cash register not to offer to return cups but it offers %s", actual.actions)
        }
        return this
    }

    private fun menuItemIds(): List<UUID> = actual.menu.map { it.id }

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): CashRegisterViewAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the %s of the cash register to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

class CashRegisterItemAssert(
    item: CashRegisterItemView,
) : AbstractAssert<CashRegisterItemAssert, CashRegisterItemView>(item, CashRegisterItemAssert::class.java) {
    fun named(name: String): CashRegisterItemAssert = check("name", actual.name, name)

    fun pricedAtCents(cents: Long): CashRegisterItemAssert = check("price", actual.priceCents, cents)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): CashRegisterItemAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the item of the cash register %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
