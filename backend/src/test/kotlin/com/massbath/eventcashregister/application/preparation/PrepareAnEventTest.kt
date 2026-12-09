package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.preparation.PrepareAnEventRequestFixtures.villageFair
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EmptyEventName
import com.massbath.eventcashregister.domain.error.EventNameTooLong
import com.massbath.eventcashregister.domain.error.InvalidVolunteerAccessCode
import com.massbath.eventcashregister.domain.error.NegativeCashFloat
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import com.massbath.eventcashregister.testing.shouldList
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
        val id = prepareAnEvent(ourAssociation, villageFair())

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
    fun `should prepare the event for the association of the organizer`() {
        // Given the organizer is logged in to the account of their association

        // When
        val id = prepareAnEvent(ourAssociation, villageFair())

        // Then
        assertThat(events).hasEventInPreparation(id).belongsTo(ourAssociation)
    }

    @Test
    fun `should prepare an event whose stand does not lend cups`() {
        val id = prepareAnEvent(ourAssociation, villageFair())

        assertThat(events).hasEventInPreparation(id).hasCupDepositOfCents(0).doesNotLendCups()
    }

    @Test
    fun `should prepare an event whose stand has a payment terminal`() {
        val id = prepareAnEvent(ourAssociation, villageFair())

        assertThat(events).hasEventInPreparation(id).hasAPaymentTerminal()
    }

    @Test
    fun `should give each prepared event its own id`() {
        val firstId = prepareAnEvent(ourAssociation, villageFair())
        val secondId = prepareAnEvent(ourAssociation, villageFair().copy(name = "Summer festival"))

        assertThat(firstId).isNotEqualTo(secondId)
        assertThat(events).hasEvents(2)
    }

    @Test
    fun `should report every invalid field at once`() {
        val request = villageFair().copy(name = "", cashFloat = Money.ofCents(-1_000), volunteerAccessCode = "12")

        val refusal = refusalOf { prepareAnEvent(ourAssociation, request) }

        refusal.shouldList(EmptyEventName::class, NegativeCashFloat::class, InvalidVolunteerAccessCode::class)
        assertThat(events).hasNoEvent()
    }

    @Nested
    inner class CashFloatRules {
        @Test
        fun `should accept an empty cash float`() {
            val id = prepareAnEvent(ourAssociation, villageFair().copy(cashFloat = Money.ofCents(0)))

            assertThat(events).hasEventInPreparation(id).hasCashFloatOfCents(0)
        }

        @ParameterizedTest
        @ValueSource(longs = [-1_000, -1])
        fun `should refuse a negative cash float`(cashFloatCents: Long) {
            val refusal = refusalOf { prepareAnEvent(ourAssociation, villageFair().copy(cashFloat = Money.ofCents(cashFloatCents))) }

            refusal shouldBe NegativeCashFloat::class
            assertThat(events).hasNoEvent()
        }
    }

    @Nested
    inner class EventNameRules {
        @ParameterizedTest
        @ValueSource(strings = ["", "   "])
        fun `should refuse an event without a name`(name: String) {
            val refusal = refusalOf { prepareAnEvent(ourAssociation, villageFair().copy(name = name)) }

            refusal shouldBe EmptyEventName::class
            assertThat(events).hasNoEvent()
        }

        @Test
        fun `should refuse an event name longer than 80 characters`() {
            val refusal = refusalOf { prepareAnEvent(ourAssociation, villageFair().copy(name = "A".repeat(81))) }

            refusal shouldBe EventNameTooLong::class
            assertThat(events).hasNoEvent()
        }

        @Test
        fun `should accept an event name of exactly 80 characters`() {
            val name = "A".repeat(80)

            val id = prepareAnEvent(ourAssociation, villageFair().copy(name = name))

            assertThat(events).hasEventInPreparation(id).isNamed(name)
        }

        @Test
        fun `should count the event name length in characters rather than in UTF-16 units`() {
            val eightyBeerMugs = "🍺".repeat(80)

            val id = prepareAnEvent(ourAssociation, villageFair().copy(name = eightyBeerMugs))

            assertThat(events).hasEventInPreparation(id).isNamed(eightyBeerMugs)
        }

        @Test
        fun `should save the event name without its surrounding spaces`() {
            val id = prepareAnEvent(ourAssociation, villageFair().copy(name = "  Village fair  "))

            assertThat(events).hasEventInPreparation(id).isNamed("Village fair")
        }
    }

    @Nested
    inner class VolunteerAccessCodeRules {
        @ParameterizedTest
        @ValueSource(strings = ["12", "ab12", "1234567", "", "48 21", "٤٨٢١"])
        fun `should refuse an invalid volunteer access code`(volunteerAccessCode: String) {
            val refusal = refusalOf { prepareAnEvent(ourAssociation, villageFair().copy(volunteerAccessCode = volunteerAccessCode)) }

            refusal shouldBe InvalidVolunteerAccessCode::class
            assertThat(events).hasNoEvent()
        }

        @ParameterizedTest
        @ValueSource(strings = ["4821", "482193"])
        fun `should accept a volunteer access code of 4 to 6 digits`(volunteerAccessCode: String) {
            val id = prepareAnEvent(ourAssociation, villageFair().copy(volunteerAccessCode = volunteerAccessCode))

            assertThat(events).hasEventInPreparation(id).hasVolunteerAccessCode(volunteerAccessCode)
        }

        @Test
        fun `should keep the leading zero of a volunteer access code`() {
            val id = prepareAnEvent(ourAssociation, villageFair().copy(volunteerAccessCode = "0482"))

            assertThat(events).hasEventInPreparation(id).hasVolunteerAccessCode("0482")
        }
    }

    @Nested
    inner class EventDateRules {
        @Test
        fun `should accept a past event date`() {
            val lastSummer = LocalDate.of(2026, 6, 14)

            val id = prepareAnEvent(ourAssociation, villageFair().copy(date = lastSummer))

            assertThat(events).hasEventInPreparation(id).isOn(lastSummer)
        }
    }
}
