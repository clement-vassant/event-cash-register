package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.testing.TestClock
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.Duration
import java.util.UUID

class WrongAccessCodeLimitTest {
    // The clock starts at 8:00:00.
    private val clock = TestClock()
    private val limit = WrongAccessCodeLimit(clock)

    private val villageFair = UUID.fromString("6c1f0a52-9d3e-4b7a-8f24-1e5d7c9b0a36")
    private val summerFestival = UUID.fromString("d47b2e19-5a8c-4f60-b3d1-9c2e6a7f0b48")
    private val leasPhone = UUID.fromString("3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13")
    private val tomsPhone = UUID.fromString("b81e4d07-2c6a-4f39-9e5d-7a0c3b6f1e28")

    /** Wrong codes typed for [event] on [phone], one every [interval] from now on: tries taken and never given back. */
    private fun givenWrongCodes(
        count: Int,
        event: UUID,
        phone: UUID,
        interval: Duration = Duration.ZERO,
    ) = repeat(count) { typed ->
        if (typed > 0) clock.advanceBy(interval)
        limit.allowsATry(event, phone)
    }

    /** Wrong codes typed for [event], each on a phone of its own, one every [interval] from now on. */
    private fun givenWrongCodesFromAsManyPhones(
        count: Int,
        event: UUID,
        interval: Duration = Duration.ZERO,
    ) = repeat(count) { typed ->
        if (typed > 0) clock.advanceBy(interval)
        limit.allowsATry(event, UUID.randomUUID())
    }

    private fun at(time: Duration) = clock.setTo(TestClock.START.plus(time))

    // 5 wrong codes a minute for one phone on one event

    @Test
    fun `should allow a try on a phone that typed no wrong code`() {
        assertThat(limit.allowsATry(villageFair, leasPhone)).isTrue()
    }

    @Test
    fun `should refuse a try on a phone that typed 5 wrong codes within the minute`() {
        // Given
        givenWrongCodes(5, villageFair, leasPhone, interval = Duration.ofSeconds(10))

        // When
        val allowed = limit.allowsATry(villageFair, leasPhone)

        // Then
        assertThat(allowed).isFalse()
    }

    @Test
    fun `should still allow a try on a phone that typed 4 wrong codes within the minute`() {
        givenWrongCodes(4, villageFair, leasPhone)

        val allowed = limit.allowsATry(villageFair, leasPhone)

        assertThat(allowed).isTrue()
    }

    @Test
    fun `should not count the tries given back, as they were no wrong code`() {
        // Given 10 right codes typed on the same phone
        repeat(10) {
            limit.allowsATry(villageFair, leasPhone)
            limit.givenBack(villageFair, leasPhone)
        }

        // When
        val allowed = limit.allowsATry(villageFair, leasPhone)

        // Then
        assertThat(allowed).isTrue()
    }

    @Test
    fun `should allow a try on another phone while a phone is refused`() {
        givenWrongCodes(5, villageFair, leasPhone)

        val allowed = limit.allowsATry(villageFair, tomsPhone)

        assertThat(allowed).isTrue()
    }

    @Test
    fun `should not count against an event the wrong codes a phone typed for another event`() {
        givenWrongCodes(5, summerFestival, leasPhone)

        val allowed = limit.allowsATry(villageFair, leasPhone)

        assertThat(allowed).isTrue()
    }

    @Test
    fun `should still refuse the phone a second before its minute ends`() {
        // Given 5 wrong codes, 10 seconds apart, the first at 8:00:00
        givenWrongCodes(5, villageFair, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:00:59
        at(Duration.ofSeconds(59))
        val allowed = limit.allowsATry(villageFair, leasPhone)

        // Then
        assertThat(allowed).isFalse()
    }

    @Test
    fun `should give the phone its 5 tries back at once when its minute ends`() {
        // Given 5 wrong codes, 10 seconds apart, the first at 8:00:00
        givenWrongCodes(5, villageFair, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val allowed = (1..6).map { limit.allowsATry(villageFair, leasPhone) }

        // Then
        assertThat(allowed).containsExactly(true, true, true, true, true, false)
    }

    @Test
    fun `should not prolong the refusal of a phone with the codes it types while refused`() {
        // Given 5 wrong codes at 8:00:00, then 5 more at 8:00:30 while the phone is refused
        givenWrongCodes(5, villageFair, leasPhone)
        at(Duration.ofSeconds(30))
        givenWrongCodes(5, villageFair, leasPhone)

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val allowed = (1..5).map { limit.allowsATry(villageFair, leasPhone) }

        // Then
        assertThat(allowed).containsOnly(true)
    }

    // 30 wrong codes a minute for one event, from any phones

    @Test
    fun `should refuse a try on a new phone after 30 wrong codes for the event from as many phones`() {
        // Given
        givenWrongCodesFromAsManyPhones(30, villageFair)

        // When
        val allowed = limit.allowsATry(villageFair, tomsPhone)

        // Then
        assertThat(allowed).isFalse()
    }

    @Test
    fun `should still allow a try after 29 wrong codes for the event from as many phones`() {
        givenWrongCodesFromAsManyPhones(29, villageFair)

        val allowed = limit.allowsATry(villageFair, tomsPhone)

        assertThat(allowed).isTrue()
    }

    @Test
    fun `should not count against an event the wrong codes typed for another event`() {
        givenWrongCodesFromAsManyPhones(30, summerFestival)

        val allowed = limit.allowsATry(villageFair, tomsPhone)

        assertThat(allowed).isTrue()
    }

    @Test
    fun `should still refuse every phone a second before the minute of the event ends`() {
        // Given 30 wrong codes, a second apart, the first at 8:00:00
        givenWrongCodesFromAsManyPhones(30, villageFair, interval = Duration.ofSeconds(1))

        // When at 8:00:59
        at(Duration.ofSeconds(59))
        val allowed = limit.allowsATry(villageFair, tomsPhone)

        // Then
        assertThat(allowed).isFalse()
    }

    @Test
    fun `should allow tries for the event again when its minute ends`() {
        // Given 30 wrong codes, a second apart, the first at 8:00:00
        givenWrongCodesFromAsManyPhones(30, villageFair, interval = Duration.ofSeconds(1))

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val allowed = limit.allowsATry(villageFair, tomsPhone)

        // Then
        assertThat(allowed).isTrue()
    }

    @Test
    fun `should not take from a phone the tries refused because of the event`() {
        // Given 30 wrong codes for the event at 8:00:00, then 5 codes typed on Léa's phone at 8:00:30 while the event is refused
        givenWrongCodesFromAsManyPhones(30, villageFair)
        at(Duration.ofSeconds(30))
        givenWrongCodes(5, villageFair, leasPhone)

        // When at 8:01:00, as the minute of the event ends but not yet the one of Léa's phone
        at(Duration.ofMinutes(1))
        val allowed = limit.allowsATry(villageFair, leasPhone)

        // Then
        assertThat(allowed).isTrue()
    }
}
