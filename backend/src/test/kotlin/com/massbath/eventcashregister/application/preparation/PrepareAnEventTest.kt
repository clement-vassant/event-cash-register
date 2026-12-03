package com.massbath.eventcashregister.application.preparation

import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.application.preparation.PrepareAnEventRequestFixtures.villageFair
import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import com.massbath.eventcashregister.domain.error.InvalidVolunteerAccessCode
import com.massbath.eventcashregister.domain.error.NegativeCashFloat
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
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

    @Test
    fun `should prepare an event with an empty menu`() {
        // Given no event

        // When
        val id = prepareAnEvent(villageFair()).shouldBeRight()

        // Then
        assertThat(events)
            .hasEventInPreparation(id)
            .isNamed("Village fair")
            .isOn(LocalDate.of(2027, 6, 14))
            .hasCashFloatOfCents(15_000)
            .hasVolunteerAccessCode("4821")
            .hasAnEmptyMenu()
    }

    @Test
    fun `should prepare an event whose stand does not lend cups`() {
        val id = prepareAnEvent(villageFair()).shouldBeRight()

        assertThat(events).hasEventInPreparation(id).hasCupDepositOfCents(0).doesNotLendCups()
    }

    @Test
    fun `should give each prepared event its own id`() {
        val firstId = prepareAnEvent(villageFair()).shouldBeRight()
        val secondId = prepareAnEvent(villageFair().copy(name = "Summer festival")).shouldBeRight()

        assertThat(firstId).isNotEqualTo(secondId)
        assertThat(events).hasEvents(2)
    }

    @Test
    fun `should report every invalid field at once`() {
        val request = villageFair().copy(name = "", cashFloatCents = -1_000, volunteerAccessCode = "12")

        val result = prepareAnEvent(request)

        result shouldBeLeft nonEmptyListOf(EmptyEventName, NegativeCashFloat, InvalidVolunteerAccessCode)
        assertThat(events).hasNoEvent()
    }

    @Nested
    inner class CashFloatRules {
        @Test
        fun `should accept an empty cash float`() {
            val id = prepareAnEvent(villageFair().copy(cashFloatCents = 0)).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).hasCashFloatOfCents(0)
        }

        @ParameterizedTest
        @ValueSource(longs = [-1_000, -1])
        fun `should refuse a negative cash float`(cashFloatCents: Long) {
            val result = prepareAnEvent(villageFair().copy(cashFloatCents = cashFloatCents))

            result shouldBeLeft nonEmptyListOf(NegativeCashFloat)
            assertThat(events).hasNoEvent()
        }
    }

    @Nested
    inner class EventNameRules {
        @ParameterizedTest
        @ValueSource(strings = ["", "   "])
        fun `should refuse an event without a name`(name: String) {
            val result = prepareAnEvent(villageFair().copy(name = name))

            result shouldBeLeft nonEmptyListOf(EmptyEventName)
            assertThat(events).hasNoEvent()
        }

        @Test
        fun `should refuse an event name longer than 80 characters`() {
            val result = prepareAnEvent(villageFair().copy(name = "A".repeat(81)))

            result shouldBeLeft nonEmptyListOf(EventNameTooLong)
            assertThat(events).hasNoEvent()
        }

        @Test
        fun `should accept an event name of exactly 80 characters`() {
            val name = "A".repeat(80)

            val id = prepareAnEvent(villageFair().copy(name = name)).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).isNamed(name)
        }

        @Test
        fun `should count the event name length in characters rather than in UTF-16 units`() {
            val eightyBeerMugs = "🍺".repeat(80)

            val id = prepareAnEvent(villageFair().copy(name = eightyBeerMugs)).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).isNamed(eightyBeerMugs)
        }

        @Test
        fun `should save the event name without its surrounding spaces`() {
            val id = prepareAnEvent(villageFair().copy(name = "  Village fair  ")).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).isNamed("Village fair")
        }
    }

    @Nested
    inner class VolunteerAccessCodeRules {
        @ParameterizedTest
        @ValueSource(strings = ["12", "ab12", "1234567", "", "48 21", "٤٨٢١"])
        fun `should refuse an invalid volunteer access code`(volunteerAccessCode: String) {
            val result = prepareAnEvent(villageFair().copy(volunteerAccessCode = volunteerAccessCode))

            result shouldBeLeft nonEmptyListOf(InvalidVolunteerAccessCode)
            assertThat(events).hasNoEvent()
        }

        @ParameterizedTest
        @ValueSource(strings = ["4821", "482193"])
        fun `should accept a volunteer access code of 4 to 6 digits`(volunteerAccessCode: String) {
            val id = prepareAnEvent(villageFair().copy(volunteerAccessCode = volunteerAccessCode)).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).hasVolunteerAccessCode(volunteerAccessCode)
        }

        @Test
        fun `should keep the leading zero of a volunteer access code`() {
            val id = prepareAnEvent(villageFair().copy(volunteerAccessCode = "0482")).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).hasVolunteerAccessCode("0482")
        }
    }

    @Nested
    inner class EventDateRules {
        @Test
        fun `should accept a past event date`() {
            val lastSummer = LocalDate.of(2026, 6, 14)

            val id = prepareAnEvent(villageFair().copy(date = lastSummer)).shouldBeRight()

            assertThat(events).hasEventInPreparation(id).isOn(lastSummer)
        }
    }
}
