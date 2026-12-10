package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.error.WrongVolunteerAccessCode
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.infrastructure.security.InMemoryVolunteerSessions
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class EnterTheCashRegisterTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val clock = TestClock()
    private val volunteerSessions = InMemoryVolunteerSessions(clock)
    private val enterTheCashRegister = EnterTheCashRegister(stands, volunteerSessions)

    private fun givenAnOpenStand(
        name: String = "Village fair",
        volunteerAccessCode: String = "4821",
    ): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(
                name = name,
                volunteerAccessCode = volunteerAccessCode,
                menu = menuOf(MenuItemId.generate() to lemonade),
            ),
        )

    // Rule: The volunteer access code of the event opens its cash register

    @Test
    fun `should let a volunteer into the cash register of an open stand with its volunteer access code`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")

        // When
        val session = enterTheCashRegister(event.id, "4821")

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should let a volunteer in with a code that starts with a zero`() {
        val event = givenAnOpenStand(volunteerAccessCode = "0482")

        val session = enterTheCashRegister(event.id, "0482")

        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should leave the event unchanged when a volunteer enters its cash register`() {
        // Given
        val event = givenAnOpenStand()

        // When
        enterTheCashRegister(event.id, "4821")

        // Then
        assertThat(events).hasEventUnchanged(event)
    }

    // Rule: Any other code is refused

    @Test
    fun `should refuse a wrong code and let nobody in`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")

        // When
        val refusal = refusalOf { enterTheCashRegister(event.id, "1234") }

        // Then
        refusal shouldBe WrongVolunteerAccessCode::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasEventUnchanged(event)
    }

    @Test
    fun `should refuse a malformed code as a wrong code`() {
        val event = givenAnOpenStand(volunteerAccessCode = "4821")

        val refusal = refusalOf { enterTheCashRegister(event.id, "482") }

        refusal shouldBe WrongVolunteerAccessCode::class
        assertThat(volunteerSessions).hasOpenedNoSession()
    }

    @Test
    fun `should refuse the code of another open stand as a wrong code`() {
        // Given
        val villageFair = givenAnOpenStand(name = "Village fair", volunteerAccessCode = "4821")
        givenAnOpenStand(name = "Summer festival", volunteerAccessCode = "7310")

        // When
        val refusal = refusalOf { enterTheCashRegister(villageFair.id, "7310") }

        // Then
        refusal shouldBe WrongVolunteerAccessCode::class
        assertThat(volunteerSessions).hasOpenedNoSession()
    }

    // Rule: Only an open stand lets volunteers in

    @Test
    fun `should refuse to let a volunteer in while the event is in preparation`() {
        // Given
        val event = villageFairInPreparation(volunteerAccessCode = "4821", menu = menuOf(MenuItemId.generate() to lemonade))
        events.save(event)

        // When
        val refusal = refusalOf { enterTheCashRegister(event.id, "4821") }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id)
    }

    @Test
    fun `should refuse an event in preparation as not open without checking the code`() {
        val event = villageFairInPreparation(volunteerAccessCode = "4821")
        events.save(event)

        val refusal = refusalOf { enterTheCashRegister(event.id, "1234") }

        refusal shouldBe EventNotOpen::class
    }

    @Test
    fun `should refuse to let a volunteer into the cash register of an unknown event`() {
        val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { enterTheCashRegister(unknownEventId, "4821") }

        refusal shouldBe EventNotFound::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasNoEvent()
    }

    // Rule: Several volunteers are in the same cash register at once

    @Test
    fun `should let a second volunteer into the cash register a volunteer is already in`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        val leasSession = enterTheCashRegister(event.id, "4821")

        // When
        val tomsSession = enterTheCashRegister(event.id, "4821")

        // Then
        assertThat(volunteerSessions)
            .hasOpenedSessionsFor(event.id, 2)
            .hasOpened(leasSession, forTheCashRegisterOf = event.id)
            .hasOpened(tomsSession, forTheCashRegisterOf = event.id)
    }

    // Rule: A closed stand lets no volunteer in

    @Test
    fun `should refuse the right code once the stand is closed, as the stand is closed`() {
        // Given
        val event =
            events.saveWithItsStandClosed(
                villageFairInPreparation(
                    volunteerAccessCode = "4821",
                    menu =
                        menuOf(
                            MenuItemId.generate() to lemonade,
                        ),
                ),
            )

        // When
        val refusal = refusalOf { enterTheCashRegister(event.id, "4821") }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasEventUnchanged(event).hasClosedEvent(event.id)
    }
}
