package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.application.preparation.EventSummaryView
import com.massbath.eventcashregister.application.preparation.EventView
import com.massbath.eventcashregister.application.preparation.MenuItemView
import com.massbath.eventcashregister.application.preparation.StandSetupToCopyView
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.ClosedEvent
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.EventSummary
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import org.assertj.core.api.AbstractAssert
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

fun assertThat(events: InMemoryEventRepository): SavedEventsAssert = SavedEventsAssert(events)

class SavedEventsAssert(
    events: InMemoryEventRepository,
) : AbstractAssert<SavedEventsAssert, InMemoryEventRepository>(events, SavedEventsAssert::class.java) {
    fun hasNoEvent(): SavedEventsAssert {
        if (actual.all().isNotEmpty()) failWithMessage("Expected no saved event but found %s", actual.all())
        return this
    }

    fun hasEvents(count: Int): SavedEventsAssert {
        if (actual.all().size != count) failWithMessage("Expected %s saved events but found %s", count, actual.all())
        return this
    }

    fun hasEventUnchanged(event: Event): SavedEventsAssert {
        val saved = savedEvent(event.id)
        if (saved !=
            event
        ) {
            failWithActualExpectedAndMessage(saved, event, "Expected the event %s to be unchanged but it is %s", event.id, saved)
        }
        return this
    }

    fun hasEventInPreparation(id: EventId): EventAssert = hasEventIn<EventInPreparation>(id, "in preparation")

    fun hasOpenEvent(id: EventId): EventAssert = hasEventIn<OpenEvent>(id, "open")

    fun hasClosedEvent(id: EventId): EventAssert = hasEventIn<ClosedEvent>(id, "closed")

    private inline fun <reified S : Event> hasEventIn(
        id: EventId,
        state: String,
    ): EventAssert {
        val event = savedEvent(id) ?: failWithActualExpectedAndMessage(null, id, "Expected a saved event with the id %s", id)
        if (event !is S) failWithMessage("Expected the event %s to be %s but it is %s", id, state, event)
        return EventAssert(event as Event)
    }

    // Whatever its association: the test checks what was saved, not what an organizer may read.
    private fun savedEvent(id: EventId): Event? = actual.all().find { it.id == id }
}

// The state of the event is checked by SavedEventsAssert: what follows holds whatever the state.
class EventAssert(
    event: Event,
) : AbstractAssert<EventAssert, Event>(event, EventAssert::class.java) {
    fun belongsTo(association: AssociationId): EventAssert = check("association", actual.association, association)

    fun isNamed(name: String): EventAssert = check("name", actual.name, EventName.hydrate(name))

    fun isOn(date: LocalDate): EventAssert = check("date", actual.date, EventDate(date))

    fun hasCashFloatOfCents(cents: Long): EventAssert = check("cash float", actual.cashFloat, CashFloat.hydrate(Money.ofCents(cents)))

    fun hasVolunteerAccessCode(code: String): EventAssert = check("volunteer access code", actual.accessCode.value, code)

    fun hasCupDepositOfCents(cents: Long): EventAssert = check("cup deposit", actual.cupDeposit, CupDeposit.hydrate(Money.ofCents(cents)))

    fun hasNoCupDeposit(): EventAssert = check("cup deposit", actual.cupDeposit, CupDeposit.NONE)

    fun lendsCups(): EventAssert = check("lending of cups", actual.cupDeposit.lendsCups(), true)

    fun doesNotLendCups(): EventAssert = check("lending of cups", actual.cupDeposit.lendsCups(), false)

    fun hasAPaymentTerminal(): EventAssert = check("payment terminal", actual.paymentTerminal, PaymentTerminal.AVAILABLE)

    fun hasNoPaymentTerminal(): EventAssert = check("payment terminal", actual.paymentTerminal, PaymentTerminal.NONE)

    fun closedAt(instant: Instant): EventAssert = check("time its stand was closed at", (actual as? ClosedEvent)?.closedAt, instant)

    // The version counts the changes saved since the event was prepared.
    fun hasBeenChangedTimes(changes: Long): EventAssert = check("number of saved changes", actual.version, changes)

    fun hasAnEmptyMenu(): EventAssert = hasMenuItemsInOrder(emptyList())

    fun hasMenuItemsInOrder(ids: List<MenuItemId>): EventAssert = check("menu items", menuItemIds(), ids)

    fun hasMenuItem(id: MenuItemId): MenuItemAssert {
        val item =
            actual.menu.items[id]
                ?: failWithActualExpectedAndMessage(
                    menuItemIds(),
                    id,
                    "Expected the menu to hold the item %s but it holds %s",
                    id,
                    menuItemIds(),
                )
        return MenuItemAssert(item as MenuItem)
    }

    fun hasMenuItemsNamedInOrder(vararg names: String): EventAssert = check("menu items", menuItemNames(), names.toList())

    fun hasMenuItemNamed(name: String): MenuItemAssert {
        val item =
            actual.menu.items.values
                .find { it.name.value == name }
                ?: failWithActualExpectedAndMessage(
                    menuItemNames(),
                    name,
                    "Expected the menu to hold an item named %s but it holds %s",
                    name,
                    menuItemNames(),
                )
        return MenuItemAssert(item as MenuItem)
    }

    fun hasNoMenuItemAmong(ids: List<MenuItemId>): EventAssert =
        check("menu items among $ids", menuItemIds().filter { it in ids }, emptyList())

    private fun menuItemIds(): List<MenuItemId> =
        actual.menu.items.keys
            .toList()

    private fun menuItemNames(): List<String> =
        actual.menu.items.values
            .map { it.name.value }

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): EventAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the event %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

class MenuItemAssert(
    item: MenuItem,
) : AbstractAssert<MenuItemAssert, MenuItem>(item, MenuItemAssert::class.java) {
    fun named(name: String): MenuItemAssert = check("name", actual.name.value, name)

    fun inCategory(category: Category): MenuItemAssert = check("category", actual.category, category)

    fun pricedAtCents(cents: Long): MenuItemAssert = check("price", actual.price.amount.cents, cents)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): MenuItemAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the menu item %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

fun assertThat(view: EventView): EventViewAssert = EventViewAssert(view)

class EventViewAssert(
    view: EventView,
) : AbstractAssert<EventViewAssert, EventView>(view, EventViewAssert::class.java) {
    fun isInPreparation(): EventViewAssert = check("status", actual.status, EventStatus.IN_PREPARATION)

    fun isOpen(): EventViewAssert = check("status", actual.status, EventStatus.OPEN)

    fun isClosed(): EventViewAssert = check("status", actual.status, EventStatus.CLOSED)

    fun closedAt(instant: Instant): EventViewAssert = check("time its stand was closed at", actual.closedAt, instant)

    fun hasNoClosingTime(): EventViewAssert = check("time its stand was closed at", actual.closedAt, null)

    fun hasAVolunteerCashRegister(): EventViewAssert = check("volunteer cash register", actual.hasAVolunteerCashRegister, true)

    fun hasNoVolunteerCashRegister(): EventViewAssert = check("volunteer cash register", actual.hasAVolunteerCashRegister, false)

    fun isNamed(name: String): EventViewAssert = check("name", actual.name, name)

    fun isOn(date: LocalDate): EventViewAssert = check("date", actual.date, date)

    fun hasCashFloatOfCents(cents: Long): EventViewAssert = check("cash float", actual.cashFloatCents, cents)

    fun hasVolunteerAccessCode(code: String): EventViewAssert = check("volunteer access code", actual.volunteerAccessCode, code)

    fun hasCupDepositOfCents(cents: Long): EventViewAssert = check("cup deposit", actual.cupDepositCents, cents)

    fun lendsCups(): EventViewAssert = check("lending of cups", actual.lendsCups, true)

    fun doesNotLendCups(): EventViewAssert = check("lending of cups", actual.lendsCups, false)

    fun hasAPaymentTerminal(): EventViewAssert = check("payment terminal", actual.paymentTerminal, PaymentTerminal.AVAILABLE)

    fun hasNoPaymentTerminal(): EventViewAssert = check("payment terminal", actual.paymentTerminal, PaymentTerminal.NONE)

    fun hasAnEmptyMenu(): EventViewAssert = hasMenuItemsInOrder(emptyList())

    fun hasMenuItemsInOrder(ids: List<MenuItemId>): EventViewAssert = check("menu items", menuItemIds(), ids.map { it.value })

    fun offersOnly(vararg actions: EventAction): EventViewAssert = check("available actions", actual.actions, actions.toSet())

    fun offersNoAction(): EventViewAssert = offersOnly()

    fun offers(vararg actions: EventAction): EventViewAssert {
        val missing = actions.toSet() - actual.actions
        if (missing.isNotEmpty()) failWithMessage("Expected the shown event to offer %s but it only offers %s", missing, actual.actions)
        return this
    }

    fun doesNotOffer(vararg actions: EventAction): EventViewAssert {
        val offered = actions.toSet() intersect actual.actions
        if (offered.isNotEmpty()) failWithMessage("Expected the shown event not to offer %s but it offers %s", offered, actual.actions)
        return this
    }

    fun hasMenuItem(id: MenuItemId): MenuItemViewAssert {
        val item =
            actual.menu.find { it.id == id.value }
                ?: failWithActualExpectedAndMessage(
                    menuItemIds(),
                    id.value,
                    "Expected the shown menu to hold the item %s but it holds %s",
                    id.value,
                    menuItemIds(),
                )
        return MenuItemViewAssert(item as MenuItemView)
    }

    fun offersToCopyTheStandSetupsOf(vararg names: String): EventViewAssert =
        check("stand setups to copy", actual.standSetupsToCopy.map { it.name }, names.toList())

    fun offersNoStandSetupToCopy(): EventViewAssert = offersToCopyTheStandSetupsOf()

    fun hasStandSetupToCopyOf(name: String): StandSetupToCopyViewAssert {
        val setup =
            actual.standSetupsToCopy.find { it.name == name }
                ?: failWithActualExpectedAndMessage(
                    actual.standSetupsToCopy.map { it.name },
                    name,
                    "Expected the shown event to offer to copy the stand setup of %s but it offers %s",
                    name,
                    actual.standSetupsToCopy.map { it.name },
                )
        return StandSetupToCopyViewAssert(setup as StandSetupToCopyView)
    }

    private fun menuItemIds(): List<UUID> = actual.menu.map { it.id }

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): EventViewAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the shown event %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

class StandSetupToCopyViewAssert(
    actual: StandSetupToCopyView,
) : AbstractAssert<StandSetupToCopyViewAssert, StandSetupToCopyView>(actual, StandSetupToCopyViewAssert::class.java) {
    fun isOf(id: EventId): StandSetupToCopyViewAssert = check("event", actual.eventId, id.value)

    fun isOn(date: LocalDate): StandSetupToCopyViewAssert = check("date", actual.date, date)

    fun hasMenuItems(count: Int): StandSetupToCopyViewAssert = check("number of menu items", actual.menuItemCount, count)

    fun hasCupDepositOfCents(cents: Long): StandSetupToCopyViewAssert = check("cup deposit", actual.cupDepositCents, cents)

    fun lendsCups(): StandSetupToCopyViewAssert = check("lending of cups", actual.lendsCups, true)

    fun doesNotLendCups(): StandSetupToCopyViewAssert = check("lending of cups", actual.lendsCups, false)

    fun hasNoPaymentTerminal(): StandSetupToCopyViewAssert = check("payment terminal", actual.paymentTerminal, PaymentTerminal.NONE)

    fun offersOnly(vararg actions: EventAction): StandSetupToCopyViewAssert = check("available actions", actual.actions, actions.toSet())

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): StandSetupToCopyViewAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the stand setup to copy %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

class MenuItemViewAssert(
    item: MenuItemView,
) : AbstractAssert<MenuItemViewAssert, MenuItemView>(item, MenuItemViewAssert::class.java) {
    fun named(name: String): MenuItemViewAssert = check("name", actual.name, name)

    fun inCategory(category: Category): MenuItemViewAssert = check("category", actual.category, category)

    fun pricedAtCents(cents: Long): MenuItemViewAssert = check("price", actual.priceCents, cents)

    fun offersOnly(vararg actions: EventAction): MenuItemViewAssert = check("available actions", actual.actions, actions.toSet())

    fun offersNoAction(): MenuItemViewAssert = offersOnly()

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): MenuItemViewAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the shown menu item %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}

fun assertThatMyEvents(events: List<EventSummaryView>): MyEventsAssert = MyEventsAssert(events)

@JvmName("assertThatMyEventSummaries")
fun assertThatMyEvents(events: List<EventSummary>): MyEventsAssert = MyEventsAssert(events.map(EventSummaryView::from))

class MyEventsAssert(
    events: List<EventSummaryView>,
) : AbstractAssert<MyEventsAssert, List<EventSummaryView>>(events, MyEventsAssert::class.java) {
    fun listsNoEvent(): MyEventsAssert {
        if (actual.isNotEmpty()) failWithMessage("Expected no listed event but found %s", names())
        return this
    }

    fun listsInOrder(vararg names: String): MyEventsAssert {
        if (names() != names.toList()) {
            failWithActualExpectedAndMessage(
                names(),
                names.toList(),
                "Expected the events %s, in this order, but got %s",
                names.toList(),
                names(),
            )
        }
        return this
    }

    fun listsIdsInOrder(ids: List<EventId>): MyEventsAssert {
        val expected = ids.map { it.value }
        if (actual.map { it.id } != expected) {
            failWithActualExpectedAndMessage(
                actual.map { it.id },
                expected,
                "Expected the events %s, in this order, but got %s",
                expected,
                actual,
            )
        }
        return this
    }

    fun doesNotList(id: EventId): MyEventsAssert {
        if (actual.any { it.id == id.value }) failWithMessage("Expected the event %s not to be listed, but it is in %s", id.value, actual)
        return this
    }

    fun hasEvent(id: EventId): EventSummaryAssert {
        val event =
            actual.find { it.id == id.value }
                ?: failWithActualExpectedAndMessage(
                    names(),
                    id.value,
                    "Expected the event %s to be listed, but the list is %s",
                    id.value,
                    actual,
                )
        return EventSummaryAssert(event as EventSummaryView)
    }

    private fun names(): List<String> = actual.map { it.name }
}

class EventSummaryAssert(
    event: EventSummaryView,
) : AbstractAssert<EventSummaryAssert, EventSummaryView>(event, EventSummaryAssert::class.java) {
    fun isNamed(name: String): EventSummaryAssert = check("name", actual.name, name)

    fun isOn(date: LocalDate): EventSummaryAssert = check("date", actual.date, date)

    fun isInPreparation(): EventSummaryAssert = check("status", actual.status, EventStatus.IN_PREPARATION)

    fun isOpen(): EventSummaryAssert = check("status", actual.status, EventStatus.OPEN)

    fun isClosed(): EventSummaryAssert = check("status", actual.status, EventStatus.CLOSED)

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): EventSummaryAssert {
        if (actualValue != expectedValue) {
            failWithActualExpectedAndMessage(
                actualValue,
                expectedValue,
                "Expected the listed event %s to be <%s> but was <%s>",
                property,
                expectedValue,
                actualValue,
            )
        }
        return this
    }
}
