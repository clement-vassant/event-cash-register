package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.TooManyWrongAccessCodes
import com.massbath.eventcashregister.domain.error.WrongVolunteerAccessCode
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.stand.VolunteerDevice
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.infrastructure.security.InMemoryVolunteerSessions
import com.massbath.eventcashregister.infrastructure.security.InMemoryWrongAccessCodes
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.time.Duration
import java.util.UUID

class EnterTheCashRegisterTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val wrongCodes = InMemoryWrongAccessCodes()
    private val clock = TestClock()
    private val volunteerSessions = InMemoryVolunteerSessions(clock)
    private val enterTheCashRegister = EnterTheCashRegister(stands, wrongCodes, volunteerSessions, clock)

    private val leasPhone = VolunteerDevice(UUID.fromString("3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13"))
    private val tomsPhone = VolunteerDevice(UUID.fromString("b81e4d07-2c6a-4f39-9e5d-7a0c3b6f1e28"))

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

    /** Wrong codes typed for the cash register of [event] on [phone], one every [interval] from now on; the clock ends on the last one. */
    private fun givenWrongCodesTyped(
        count: Int,
        event: EventId,
        phone: VolunteerDevice,
        interval: Duration = Duration.ZERO,
    ) {
        repeat(count) { typed ->
            if (typed > 0) clock.advanceBy(interval)
            wrongCodes.record(event, phone, clock.instant())
        }
    }

    private fun givenWrongCodesTypedFromAsManyPhones(
        count: Int,
        event: EventId,
    ) = repeat(count) { wrongCodes.record(event, VolunteerDevice(UUID.randomUUID()), clock.instant()) }

    // Rule: The volunteer access code of the event opens its cash register

    @Test
    fun `should let a volunteer into the cash register of an open stand with its volunteer access code`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")

        // When
        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone))

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should let a volunteer in with a code that starts with a zero`() {
        val event = givenAnOpenStand(volunteerAccessCode = "0482")

        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "0482", leasPhone))

        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should leave the event unchanged when a volunteer enters its cash register`() {
        // Given
        val event = givenAnOpenStand()

        // When
        enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone))

        // Then
        assertThat(events).hasEventUnchanged(event)
    }

    // Rule: Any other code is refused

    @Test
    fun `should refuse a wrong code and let nobody in`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")

        // When
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "1234", leasPhone)) }

        // Then
        refusal shouldBe WrongVolunteerAccessCode::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasEventUnchanged(event)
    }

    @Test
    fun `should refuse a malformed code as a wrong code`() {
        val event = givenAnOpenStand(volunteerAccessCode = "4821")

        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "482", leasPhone)) }

        refusal shouldBe WrongVolunteerAccessCode::class
        assertThat(volunteerSessions).hasOpenedNoSession()
    }

    @Test
    fun `should refuse the code of another open stand as a wrong code`() {
        // Given
        val villageFair = givenAnOpenStand(name = "Village fair", volunteerAccessCode = "4821")
        givenAnOpenStand(name = "Summer festival", volunteerAccessCode = "7310")

        // When
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(villageFair.id, "7310", leasPhone)) }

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
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone)) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id)
    }

    @Test
    fun `should refuse an event in preparation as not open without checking the code`() {
        val event = villageFairInPreparation(volunteerAccessCode = "4821")
        events.save(event)

        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "1234", leasPhone)) }

        refusal shouldBe EventNotOpen::class
    }

    @Test
    fun `should refuse to let a volunteer into the cash register of an unknown event`() {
        val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(unknownEventId, "4821", leasPhone)) }

        refusal shouldBe EventNotFound::class
        assertThat(volunteerSessions).hasOpenedNoSession()
        assertThat(events).hasNoEvent()
    }

    // Rule: After 5 wrong codes within a minute, a phone is refused until the oldest one is a minute old

    @Test
    fun `should refuse the right code on a phone that typed 5 wrong codes within the last minute`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        givenWrongCodesTyped(5, event.id, leasPhone, interval = Duration.ofSeconds(10))

        // When
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone)) }

        // Then
        refusal shouldBe TooManyWrongAccessCodes::class
        assertThat(volunteerSessions).hasOpenedNoSession()
    }

    @Test
    fun `should count each wrong code against the phone it was typed on`() {
        // Given Léa typed 5 wrong codes, each refused as a wrong code
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        val wrongCode = EnterTheCashRegisterRequest(event.id, "1234", leasPhone)
        repeat(5) { refusalOf { enterTheCashRegister(wrongCode) } shouldBe WrongVolunteerAccessCode::class }

        // When
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone)) }

        // Then
        refusal shouldBe TooManyWrongAccessCodes::class
    }

    @Test
    fun `should still let a phone in after 4 wrong codes within the last minute`() {
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        givenWrongCodesTyped(4, event.id, leasPhone)

        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone))

        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should let another phone in while a phone is refused for too many wrong codes`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        givenWrongCodesTyped(5, event.id, leasPhone)

        // When
        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", tomsPhone))

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should let the phone in again once the oldest of its 5 wrong codes is a minute old`() {
        // Given 5 wrong codes, 10 seconds apart, the oldest typed at 8:00:00
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        val oldest = clock.instant()
        givenWrongCodesTyped(5, event.id, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:01:00
        clock.setTo(oldest.plus(Duration.ofMinutes(1)))
        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone))

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should still refuse the phone a second before the oldest of its 5 wrong codes is a minute old`() {
        // Given 5 wrong codes, 10 seconds apart, the oldest typed at 8:00:00
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        val oldest = clock.instant()
        givenWrongCodesTyped(5, event.id, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:00:59
        clock.setTo(oldest.plus(Duration.ofSeconds(59)))
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone)) }

        // Then
        refusal shouldBe TooManyWrongAccessCodes::class
    }

    @Test
    fun `should not count the codes typed while the phone is refused, so it gets in once the oldest wrong one is a minute old`() {
        // Given 5 wrong codes at 8:00:00, then 5 more typed at 8:00:30 while the phone is refused
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        val oldest = clock.instant()
        givenWrongCodesTyped(5, event.id, leasPhone)
        clock.advanceBy(Duration.ofSeconds(30))
        val wrongCode = EnterTheCashRegisterRequest(event.id, "1234", leasPhone)
        repeat(5) { refusalOf { enterTheCashRegister(wrongCode) } shouldBe TooManyWrongAccessCodes::class }

        // When at 8:01:00
        clock.setTo(oldest.plus(Duration.ofMinutes(1)))
        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone))

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should not count against a stand the wrong codes typed for another stand`() {
        // Given Léa typed 5 wrong codes for the summer festival
        val villageFair = givenAnOpenStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAnOpenStand(name = "Summer festival", volunteerAccessCode = "7310")
        givenWrongCodesTyped(5, summerFestival.id, leasPhone)

        // When
        val session = enterTheCashRegister(EnterTheCashRegisterRequest(villageFair.id, "4821", leasPhone))

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = villageFair.id)
    }

    // Rule: After 30 wrong codes within a minute, from any phones, the cash register lets no new volunteer in
    // until the oldest one is a minute old

    @Test
    fun `should refuse the right code on every phone after 30 wrong codes within the last minute from several phones`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        givenWrongCodesTypedFromAsManyPhones(30, event.id)

        // When
        val refusal = refusalOf { enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", tomsPhone)) }

        // Then
        refusal shouldBe TooManyWrongAccessCodes::class
        assertThat(volunteerSessions).hasOpenedNoSession()
    }

    @Test
    fun `should still let a volunteer in after 29 wrong codes within the last minute from several phones`() {
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        givenWrongCodesTypedFromAsManyPhones(29, event.id)

        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", tomsPhone))

        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    @Test
    fun `should let volunteers in again once the oldest of the 30 wrong codes is a minute old`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        givenWrongCodesTypedFromAsManyPhones(30, event.id)

        // When
        clock.advanceBy(Duration.ofMinutes(1))
        val session = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", tomsPhone))

        // Then
        assertThat(volunteerSessions).hasOpened(session, forTheCashRegisterOf = event.id)
    }

    // Rule: Several volunteers are in the same cash register at once

    @Test
    fun `should let a second phone into the cash register a volunteer is already in`() {
        // Given
        val event = givenAnOpenStand(volunteerAccessCode = "4821")
        val leasSession = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", leasPhone))

        // When
        val tomsSession = enterTheCashRegister(EnterTheCashRegisterRequest(event.id, "4821", tomsPhone))

        // Then
        assertThat(volunteerSessions)
            .hasOpenedSessionsFor(event.id, 2)
            .hasOpened(leasSession, forTheCashRegisterOf = event.id)
            .hasOpened(tomsSession, forTheCashRegisterOf = event.id)
    }
}
