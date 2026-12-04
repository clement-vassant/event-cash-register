package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.aNewOrganization
import com.massbath.eventcashregister.domain.organization.OrganizationId
import com.massbath.eventcashregister.testing.assertThatMyEvents
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

/**
 * Behaviour every EventQueryService adapter must honour, played against the in-memory fake and the jOOQ adapter.
 * Each test works for an organization of its own, so that the events other tests saved in the database stay out of its list.
 */
interface EventQueryServiceContract {
    val events: EventRepository
    val queries: EventQueryService

    private fun givenAnEvent(
        organization: OrganizationId,
        name: String,
        date: LocalDate,
        id: EventId = EventId.generate(),
    ): EventInPreparation = villageFairInPreparation(id = id, organization = organization, name = name, date = date).also(events::save)

    @Test
    fun `should list upcoming events from the nearest, then past events from the most recent`() {
        // Given
        val organization = aNewOrganization()
        givenAnEvent(organization, "School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent(organization, "Lotto", LocalDate.of(2027, 2, 2))
        givenAnEvent(organization, "Flea market", LocalDate.of(2027, 2, 2))
        givenAnEvent(organization, "Christmas market", LocalDate.of(2026, 12, 4))
        givenAnEvent(organization, "Car boot sale", LocalDate.of(2026, 9, 1))
        givenAnEvent(organization, "Village fair", LocalDate.of(2026, 6, 20))

        // When
        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed)
            .listsInOrder("Christmas market", "Flea market", "Lotto", "School fair", "Car boot sale", "Village fair")
    }

    @Test
    fun `should list each event with its name, its date and its status`() {
        val organization = aNewOrganization()
        val event = givenAnEvent(organization, "Christmas market", LocalDate.of(2026, 12, 4))

        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed)
            .hasEvent(event.id)
            .isNamed("Christmas market")
            .isOn(LocalDate.of(2026, 12, 4))
            .isInPreparation()
    }

    @Test
    fun `should list an event of yesterday after every upcoming event`() {
        val organization = aNewOrganization()
        givenAnEvent(organization, "Car boot sale", LocalDate.of(2026, 12, 3))
        givenAnEvent(organization, "School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent(organization, "Christmas market", LocalDate.of(2026, 12, 4))

        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed).listsInOrder("Christmas market", "School fair", "Car boot sale")
    }

    @Test
    fun `should order past events of the same date by name too`() {
        val organization = aNewOrganization()
        givenAnEvent(organization, "Village fair", LocalDate.of(2026, 6, 20))
        givenAnEvent(organization, "Car boot sale", LocalDate.of(2026, 6, 20))

        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed).listsInOrder("Car boot sale", "Village fair")
    }

    // Names are ordered as stored, code point by code point (PostgreSQL's COLLATE "C"), whatever the locale of the database.
    @Test
    fun `should order events of the same date by the code points of their names, accented capitals last`() {
        // Given
        val organization = aNewOrganization()
        val date = LocalDate.of(2027, 2, 2)
        givenAnEvent(organization, "Éclair tasting", date)
        givenAnEvent(organization, "apple fair", date)
        givenAnEvent(organization, "Zumba party", date)
        givenAnEvent(organization, "Eel festival", date)

        // When
        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).listsInOrder("Eel festival", "Zumba party", "apple fair", "Éclair tasting")
    }

    // PostgreSQL orders uuids byte by byte; java.util.UUID.compareTo would put the ffffffff… id first.
    @Test
    fun `should order events of the same date and name by their id, byte by byte`() {
        // Given
        val organization = aNewOrganization()
        val date = LocalDate.of(2027, 2, 2)
        val high = EventId(UUID.fromString("ffffffff-0000-4000-8000-000000000000"))
        val low = EventId(UUID.fromString("11111111-0000-4000-8000-000000000000"))
        givenAnEvent(organization, "Lotto", date, high)
        givenAnEvent(organization, "Lotto", date, low)

        // When
        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).listsIdsInOrder(listOf(low, high))
    }

    @Test
    fun `should not list the events of another organization`() {
        // Given
        val organization = aNewOrganization()
        val ours = givenAnEvent(organization, "Christmas market", LocalDate.of(2026, 12, 4))
        val theirs = givenAnEvent(aNewOrganization(), "Flea market", LocalDate.of(2027, 2, 2))

        // When
        val listed = queries.findEventsOf(organization, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).listsIdsInOrder(listOf(ours.id)).doesNotList(theirs.id)
    }

    @Test
    fun `should list no event for an organization without events`() {
        givenAnEvent(aNewOrganization(), "Flea market", LocalDate.of(2027, 2, 2))

        val listed = queries.findEventsOf(aNewOrganization(), today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed).listsNoEvent()
    }
}
