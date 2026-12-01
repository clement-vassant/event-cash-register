package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

/** Behaviour every EventRepository adapter must honour, played against the in-memory fake and the jOOQ adapter. */
interface EventRepositoryContract {
    val events: EventRepository

    @Test
    fun `should save and reload an event in preparation`() {
        // Given
        val event = villageFairInPreparation()

        // When
        events.save(event)

        // Then
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should reload an event with an empty cash float and a past date`() {
        val event = villageFairInPreparation(cashFloatCents = 0, date = LocalDate.of(2026, 6, 14))

        events.save(event)

        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should reload the volunteer access code with its leading zero`() {
        val event = villageFairInPreparation(volunteerAccessCode = "0482")

        events.save(event)

        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should reload an event name of 80 characters outside the ASCII range`() {
        val event = villageFairInPreparation(name = "🍺".repeat(80))

        events.save(event)

        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should find no event for an unknown id`() {
        val unknownId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        assertThat(events.findBy(unknownId)).isNull()
    }
}
