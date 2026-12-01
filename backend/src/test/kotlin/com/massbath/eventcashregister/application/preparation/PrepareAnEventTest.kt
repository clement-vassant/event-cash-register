package com.massbath.eventcashregister.application.preparation

import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.application.preparation.PrepareAnEventRequestFixtures.villageFair
import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import com.massbath.eventcashregister.domain.error.InvalidVolunteerAccessCode
import com.massbath.eventcashregister.domain.error.NegativeCashFloat
import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.shouldBeLeft
import com.massbath.eventcashregister.testing.shouldBeRight
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.time.LocalDate

class PrepareAnEventTest {
    private val events = InMemoryEventRepository()
    private val prepareAnEvent = PrepareAnEvent(events)

    private fun preparedEvent(id: EventId): EventInPreparation {
        val event = events.findBy(id)
        assertThat(event).isInstanceOf(EventInPreparation::class.java)
        return event as EventInPreparation
    }

    @Test
    fun `should prepare an event with an empty menu`() {
        // Given no event

        // When
        val id = prepareAnEvent(villageFair()).shouldBeRight()

        // Then
        val event = preparedEvent(id)
        assertThat(event.name).isEqualTo(EventName.hydrate("Village fair"))
        assertThat(event.date).isEqualTo(EventDate(LocalDate.of(2027, 6, 14)))
        assertThat(event.cashFloat).isEqualTo(CashFloat.hydrate(Money.ofCents(15_000)))
        assertThat(event.accessCode.value).isEqualTo("4821")
        assertThat(event.menu.isEmpty()).isTrue()
    }

    @Test
    fun `should give each prepared event its own id`() {
        val firstId = prepareAnEvent(villageFair()).shouldBeRight()
        val secondId = prepareAnEvent(villageFair().copy(name = "Summer festival")).shouldBeRight()

        assertThat(firstId).isNotEqualTo(secondId)
        assertThat(events.all()).hasSize(2)
    }

    @Test
    fun `should report every invalid field at once`() {
        val request = villageFair().copy(name = "", cashFloatCents = -1_000, volunteerAccessCode = "12")

        val result = prepareAnEvent(request)

        result shouldBeLeft nonEmptyListOf(EmptyEventName, NegativeCashFloat, InvalidVolunteerAccessCode)
        assertThat(events.all()).isEmpty()
    }

    @Nested
    inner class CashFloatRules {
        @Test
        fun `should accept an empty cash float`() {
            val id = prepareAnEvent(villageFair().copy(cashFloatCents = 0)).shouldBeRight()

            assertThat(preparedEvent(id).cashFloat).isEqualTo(CashFloat.hydrate(Money.ofCents(0)))
        }

        @ParameterizedTest
        @ValueSource(longs = [-1_000, -1])
        fun `should refuse a negative cash float`(cashFloatCents: Long) {
            val result = prepareAnEvent(villageFair().copy(cashFloatCents = cashFloatCents))

            result shouldBeLeft nonEmptyListOf(NegativeCashFloat)
            assertThat(events.all()).isEmpty()
        }
    }

    @Nested
    inner class EventNameRules {
        @ParameterizedTest
        @ValueSource(strings = ["", "   "])
        fun `should refuse an event without a name`(name: String) {
            val result = prepareAnEvent(villageFair().copy(name = name))

            result shouldBeLeft nonEmptyListOf(EmptyEventName)
            assertThat(events.all()).isEmpty()
        }

        @Test
        fun `should refuse an event name longer than 80 characters`() {
            val result = prepareAnEvent(villageFair().copy(name = "A".repeat(81)))

            result shouldBeLeft nonEmptyListOf(EventNameTooLong)
            assertThat(events.all()).isEmpty()
        }

        @Test
        fun `should accept an event name of exactly 80 characters`() {
            val name = "A".repeat(80)

            val id = prepareAnEvent(villageFair().copy(name = name)).shouldBeRight()

            assertThat(preparedEvent(id).name).isEqualTo(EventName.hydrate(name))
        }

        @Test
        fun `should count the event name length in characters rather than in UTF-16 units`() {
            val eightyBeerMugs = "🍺".repeat(80)

            val id = prepareAnEvent(villageFair().copy(name = eightyBeerMugs)).shouldBeRight()

            assertThat(preparedEvent(id).name).isEqualTo(EventName.hydrate(eightyBeerMugs))
        }

        @Test
        fun `should save the event name without its surrounding spaces`() {
            val id = prepareAnEvent(villageFair().copy(name = "  Village fair  ")).shouldBeRight()

            assertThat(preparedEvent(id).name).isEqualTo(EventName.hydrate("Village fair"))
        }
    }

    @Nested
    inner class VolunteerAccessCodeRules {
        @ParameterizedTest
        @ValueSource(strings = ["12", "ab12", "1234567", "", "48 21", "٤٨٢١"])
        fun `should refuse an invalid volunteer access code`(volunteerAccessCode: String) {
            val result = prepareAnEvent(villageFair().copy(volunteerAccessCode = volunteerAccessCode))

            result shouldBeLeft nonEmptyListOf(InvalidVolunteerAccessCode)
            assertThat(events.all()).isEmpty()
        }

        @ParameterizedTest
        @ValueSource(strings = ["4821", "482193"])
        fun `should accept a volunteer access code of 4 to 6 digits`(volunteerAccessCode: String) {
            val id = prepareAnEvent(villageFair().copy(volunteerAccessCode = volunteerAccessCode)).shouldBeRight()

            assertThat(preparedEvent(id).accessCode.value).isEqualTo(volunteerAccessCode)
        }

        @Test
        fun `should keep the leading zero of a volunteer access code`() {
            val id = prepareAnEvent(villageFair().copy(volunteerAccessCode = "0482")).shouldBeRight()

            assertThat(preparedEvent(id).accessCode.value).isEqualTo("0482")
        }
    }

    @Nested
    inner class EventDateRules {
        @Test
        fun `should accept a past event date`() {
            val lastSummer = LocalDate.of(2026, 6, 14)

            val id = prepareAnEvent(villageFair().copy(date = lastSummer)).shouldBeRight()

            assertThat(preparedEvent(id).date).isEqualTo(EventDate(lastSummer))
        }
    }
}
