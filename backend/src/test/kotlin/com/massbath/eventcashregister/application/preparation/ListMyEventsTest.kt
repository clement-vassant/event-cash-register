package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.anotherOrganization
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.ourOrganization
import com.massbath.eventcashregister.domain.organization.OrganizationId
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventQueryService
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThatMyEvents
import org.junit.jupiter.api.Test
import java.time.Instant
import java.time.LocalDate

class ListMyEventsTest {
    private val events = InMemoryEventRepository()
    private val clock = TestClock(Instant.parse("2026-12-04T10:00:00Z"))
    private val listMyEvents = ListMyEvents(InMemoryEventQueryService(events), clock)

    private fun givenAnEvent(
        name: String,
        date: LocalDate,
        organization: OrganizationId = ourOrganization,
    ): EventInPreparation = villageFairInPreparation(organization = organization, name = name, date = date).also(events::save)

    @Test
    fun `should list upcoming events from the nearest, then past events from the most recent`() {
        // Given today is 04/12/2026
        givenAnEvent("School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent("Lotto", LocalDate.of(2027, 2, 2))
        givenAnEvent("Flea market", LocalDate.of(2027, 2, 2))
        givenAnEvent("Christmas market", LocalDate.of(2026, 12, 4))
        givenAnEvent("Car boot sale", LocalDate.of(2026, 9, 1))
        givenAnEvent("Village fair", LocalDate.of(2026, 6, 20))

        // When
        val myEvents = listMyEvents(ourOrganization)

        // Then
        assertThatMyEvents(myEvents)
            .listsInOrder("Christmas market", "Flea market", "Lotto", "School fair", "Car boot sale", "Village fair")
    }

    @Test
    fun `should list each event with its name, its date and its status`() {
        val event = givenAnEvent("School fair", LocalDate.of(2027, 6, 14))

        val myEvents = listMyEvents(ourOrganization)

        assertThatMyEvents(myEvents)
            .hasEvent(event.id)
            .isNamed("School fair")
            .isOn(LocalDate.of(2027, 6, 14))
            .isInPreparation()
    }

    @Test
    fun `should list an event of today as upcoming until the day is over`() {
        // Given
        givenAnEvent("Car boot sale", LocalDate.of(2026, 9, 1))
        givenAnEvent("School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent("Christmas market", LocalDate.of(2026, 12, 4))
        clock.setTo(Instant.parse("2026-12-04T23:59:59Z"))

        // When
        val myEvents = listMyEvents(ourOrganization)

        // Then
        assertThatMyEvents(myEvents).listsInOrder("Christmas market", "School fair", "Car boot sale")
    }

    @Test
    fun `should list an event as past from the day after it`() {
        // Given
        givenAnEvent("Car boot sale", LocalDate.of(2026, 9, 1))
        givenAnEvent("School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent("Christmas market", LocalDate.of(2026, 12, 4))
        clock.setTo(Instant.parse("2026-12-05T00:00:00Z"))

        // When
        val myEvents = listMyEvents(ourOrganization)

        // Then
        assertThatMyEvents(myEvents).listsInOrder("School fair", "Christmas market", "Car boot sale")
    }

    @Test
    fun `should not list the events of another organization`() {
        // Given
        val ours = givenAnEvent("Christmas market", LocalDate.of(2026, 12, 4))
        val theirs = givenAnEvent("Flea market", LocalDate.of(2027, 2, 2), organization = anotherOrganization)

        // When
        val myEvents = listMyEvents(ourOrganization)

        // Then
        assertThatMyEvents(myEvents).listsIdsInOrder(listOf(ours.id)).doesNotList(theirs.id)
    }

    @Test
    fun `should list no event when the organization has none`() {
        givenAnEvent("Flea market", LocalDate.of(2027, 2, 2), organization = anotherOrganization)

        val myEvents = listMyEvents(ourOrganization)

        assertThatMyEvents(myEvents).listsNoEvent()
    }
}
