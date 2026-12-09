package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.testing.assertThatMyEvents
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

class MyEventsTest {
    private val today = LocalDate.of(2026, 12, 4)

    private fun anEvent(
        name: String,
        date: LocalDate,
        id: EventId = EventId.generate(),
    ): EventSummary = EventSummary(id, EventName.create(name), EventDate(date), EventStatus.IN_PREPARATION)

    @Test
    fun `should list upcoming events from the nearest, then past events from the most recent`() {
        // Given
        val myEvents =
            MyEvents.hydrate(
                listOf(
                    anEvent("Village fair", LocalDate.of(2026, 6, 20)),
                    anEvent("School fair", LocalDate.of(2027, 6, 14)),
                    anEvent("Car boot sale", LocalDate.of(2026, 9, 1)),
                    anEvent("Flea market", LocalDate.of(2027, 2, 2)),
                ),
            )

        // When
        val listed = myEvents.upcomingFirst(today)

        // Then
        assertThatMyEvents(listed).listsInOrder("Flea market", "School fair", "Car boot sale", "Village fair")
    }

    @Test
    fun `should list an event taking place today as upcoming`() {
        val myEvents =
            MyEvents.hydrate(
                listOf(
                    anEvent("Car boot sale", LocalDate.of(2026, 9, 1)),
                    anEvent("Flea market", LocalDate.of(2027, 2, 2)),
                    anEvent("Christmas market", today),
                ),
            )

        val listed = myEvents.upcomingFirst(today)

        assertThatMyEvents(listed).listsInOrder("Christmas market", "Flea market", "Car boot sale")
    }

    @Test
    fun `should list an event of yesterday after every upcoming event`() {
        val myEvents =
            MyEvents.hydrate(
                listOf(
                    anEvent("Car boot sale", today.minusDays(1)),
                    anEvent("School fair", LocalDate.of(2027, 6, 14)),
                    anEvent("Christmas market", today),
                ),
            )

        val listed = myEvents.upcomingFirst(today)

        assertThatMyEvents(listed).listsInOrder("Christmas market", "School fair", "Car boot sale")
    }

    @Test
    fun `should list upcoming events of the same date by name`() {
        val myEvents =
            MyEvents.hydrate(
                listOf(
                    anEvent("Lotto", LocalDate.of(2027, 2, 2)),
                    anEvent("Flea market", LocalDate.of(2027, 2, 2)),
                ),
            )

        val listed = myEvents.upcomingFirst(today)

        assertThatMyEvents(listed).listsInOrder("Flea market", "Lotto")
    }

    @Test
    fun `should list past events of the same date by name too`() {
        val myEvents =
            MyEvents.hydrate(
                listOf(
                    anEvent("Village fair", LocalDate.of(2026, 6, 20)),
                    anEvent("Car boot sale", LocalDate.of(2026, 6, 20)),
                ),
            )

        val listed = myEvents.upcomingFirst(today)

        assertThatMyEvents(listed).listsInOrder("Car boot sale", "Village fair")
    }

    @Test
    fun `should list events of the same date in alphabetical order, whatever their case and accents`() {
        // Given
        val date = LocalDate.of(2027, 2, 2)
        val myEvents =
            MyEvents.hydrate(
                listOf(
                    anEvent("Zumba party", date),
                    anEvent("Eel festival", date),
                    anEvent("apple fair", date),
                    anEvent("Éclair tasting", date),
                ),
            )

        // When
        val listed = myEvents.upcomingFirst(today)

        // Then
        assertThatMyEvents(listed).listsInOrder("apple fair", "Éclair tasting", "Eel festival", "Zumba party")
    }

    @Test
    fun `should list namesakes of the same date in the same order, whatever the order they were read in`() {
        // Given
        val date = LocalDate.of(2027, 2, 2)
        val one = anEvent("Lotto", date, EventId(UUID.fromString("11111111-0000-4000-8000-000000000000")))
        val other = anEvent("Lotto", date, EventId(UUID.fromString("22222222-0000-4000-8000-000000000000")))

        // When
        val listed = MyEvents.hydrate(listOf(one, other)).upcomingFirst(today)
        val listedAgain = MyEvents.hydrate(listOf(other, one)).upcomingFirst(today)

        // Then
        assertThatMyEvents(listed).listsIdsInOrder(listOf(one.id, other.id))
        assertThatMyEvents(listedAgain).listsIdsInOrder(listOf(one.id, other.id))
    }

    @Test
    fun `should list no event when there is none`() {
        val listed = MyEvents.hydrate(emptyList()).upcomingFirst(today)

        assertThatMyEvents(listed).listsNoEvent()
    }
}
