package com.massbath.eventcashregister.testing

import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import org.assertj.core.api.AbstractAssert
import java.time.LocalDate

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

    fun hasEventInPreparation(id: EventId): EventInPreparationAssert {
        val event = actual.findBy(id) ?: failWithActualExpectedAndMessage(null, id, "Expected a saved event with the id %s", id)
        if (event !is EventInPreparation) failWithMessage("Expected the event %s to be in preparation but it is %s", id, event)
        return EventInPreparationAssert(event as EventInPreparation)
    }
}

class EventInPreparationAssert(
    event: EventInPreparation,
) : AbstractAssert<EventInPreparationAssert, EventInPreparation>(event, EventInPreparationAssert::class.java) {
    fun isNamed(name: String): EventInPreparationAssert = check("name", actual.name, EventName.hydrate(name))

    fun isOn(date: LocalDate): EventInPreparationAssert = check("date", actual.date, EventDate(date))

    fun hasCashFloatOfCents(cents: Long): EventInPreparationAssert =
        check("cash float", actual.cashFloat, CashFloat.hydrate(Money.ofCents(cents)))

    fun hasVolunteerAccessCode(code: String): EventInPreparationAssert = check("volunteer access code", actual.accessCode.value, code)

    fun hasAnEmptyMenu(): EventInPreparationAssert {
        if (!actual.menu.isEmpty()) failWithMessage("Expected the event to have an empty menu but it has %s", actual.menu)
        return this
    }

    private fun <T> check(
        property: String,
        actualValue: T,
        expectedValue: T,
    ): EventInPreparationAssert {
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
