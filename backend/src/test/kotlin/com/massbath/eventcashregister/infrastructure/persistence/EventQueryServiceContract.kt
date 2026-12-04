package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.association.AssociationFixtures.aNewAssociation
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.testing.assertThatMyEvents
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

/**
 * Behaviour every EventQueryService adapter must honour, played against the in-memory fake and the jOOQ adapter.
 * Each test works for an association of its own, so that the events other tests saved in the database stay out of its list.
 */
interface EventQueryServiceContract {
    val events: EventRepository
    val queries: EventQueryService

    private fun givenAnEvent(
        association: AssociationId,
        name: String,
        date: LocalDate,
        id: EventId = EventId.generate(),
    ): EventInPreparation = villageFairInPreparation(id = id, association = association, name = name, date = date).also(events::save)

    @Test
    fun `should list upcoming events from the nearest, then past events from the most recent`() {
        // Given
        val association = aNewAssociation()
        givenAnEvent(association, "School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent(association, "Lotto", LocalDate.of(2027, 2, 2))
        givenAnEvent(association, "Flea market", LocalDate.of(2027, 2, 2))
        givenAnEvent(association, "Christmas market", LocalDate.of(2026, 12, 4))
        givenAnEvent(association, "Car boot sale", LocalDate.of(2026, 9, 1))
        givenAnEvent(association, "Village fair", LocalDate.of(2026, 6, 20))

        // When
        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed)
            .listsInOrder("Christmas market", "Flea market", "Lotto", "School fair", "Car boot sale", "Village fair")
    }

    @Test
    fun `should list each event with its name, its date and its status`() {
        val association = aNewAssociation()
        val event = givenAnEvent(association, "Christmas market", LocalDate.of(2026, 12, 4))

        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed)
            .hasEvent(event.id)
            .isNamed("Christmas market")
            .isOn(LocalDate.of(2026, 12, 4))
            .isInPreparation()
    }

    @Test
    fun `should list an event whose stand is open as open`() {
        // Given
        val association = aNewAssociation()
        val event =
            events.saveWithItsStandOpen(
                villageFairInPreparation(
                    association = association,
                    name = "Christmas market",
                    date = LocalDate.of(2026, 12, 4),
                    menu = menuOf(MenuItemId.generate() to lemonade),
                ),
            )

        // When
        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).hasEvent(event.id).isNamed("Christmas market").isOpen()
    }

    @Test
    fun `should list an event of yesterday after every upcoming event`() {
        val association = aNewAssociation()
        givenAnEvent(association, "Car boot sale", LocalDate.of(2026, 12, 3))
        givenAnEvent(association, "School fair", LocalDate.of(2027, 6, 14))
        givenAnEvent(association, "Christmas market", LocalDate.of(2026, 12, 4))

        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed).listsInOrder("Christmas market", "School fair", "Car boot sale")
    }

    @Test
    fun `should order past events of the same date by name too`() {
        val association = aNewAssociation()
        givenAnEvent(association, "Village fair", LocalDate.of(2026, 6, 20))
        givenAnEvent(association, "Car boot sale", LocalDate.of(2026, 6, 20))

        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed).listsInOrder("Car boot sale", "Village fair")
    }

    // Names are ordered as stored, code point by code point (PostgreSQL's COLLATE "C"), whatever the locale of the database.
    @Test
    fun `should order events of the same date by the code points of their names, accented capitals last`() {
        // Given
        val association = aNewAssociation()
        val date = LocalDate.of(2027, 2, 2)
        givenAnEvent(association, "Éclair tasting", date)
        givenAnEvent(association, "apple fair", date)
        givenAnEvent(association, "Zumba party", date)
        givenAnEvent(association, "Eel festival", date)

        // When
        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).listsInOrder("Eel festival", "Zumba party", "apple fair", "Éclair tasting")
    }

    // PostgreSQL orders uuids byte by byte; java.util.UUID.compareTo would put the ffffffff… id first.
    @Test
    fun `should order events of the same date and name by their id, byte by byte`() {
        // Given
        val association = aNewAssociation()
        val date = LocalDate.of(2027, 2, 2)
        val high = EventId(UUID.fromString("ffffffff-0000-4000-8000-000000000000"))
        val low = EventId(UUID.fromString("11111111-0000-4000-8000-000000000000"))
        givenAnEvent(association, "Lotto", date, high)
        givenAnEvent(association, "Lotto", date, low)

        // When
        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).listsIdsInOrder(listOf(low, high))
    }

    @Test
    fun `should not list the events of another association`() {
        // Given
        val association = aNewAssociation()
        val ours = givenAnEvent(association, "Christmas market", LocalDate.of(2026, 12, 4))
        val theirs = givenAnEvent(aNewAssociation(), "Flea market", LocalDate.of(2027, 2, 2))

        // When
        val listed = queries.findEventsOf(association, today = LocalDate.of(2026, 12, 4))

        // Then
        assertThatMyEvents(listed).listsIdsInOrder(listOf(ours.id)).doesNotList(theirs.id)
    }

    @Test
    fun `should list no event for an association without events`() {
        givenAnEvent(aNewAssociation(), "Flea market", LocalDate.of(2027, 2, 2))

        val listed = queries.findEventsOf(aNewAssociation(), today = LocalDate.of(2026, 12, 4))

        assertThatMyEvents(listed).listsNoEvent()
    }
}
