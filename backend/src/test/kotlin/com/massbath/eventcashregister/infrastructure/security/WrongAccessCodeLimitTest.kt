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

    /** Wrong codes counted for [event] on [phone], one every [interval] from now on; the clock ends on the last one. */
    private fun givenWrongCodes(
        count: Int,
        event: UUID,
        phone: UUID,
        interval: Duration = Duration.ZERO,
    ) = repeat(count) { typed ->
        if (typed > 0) clock.advanceBy(interval)
        limit.countAWrongCode(event, phone)
    }

    /** Wrong codes counted for [event], each on a phone of its own, one every [interval] from now on. */
    private fun givenWrongCodesFromAsManyPhones(
        count: Int,
        event: UUID,
        interval: Duration = Duration.ZERO,
    ) = repeat(count) { typed ->
        if (typed > 0) clock.advanceBy(interval)
        limit.countAWrongCode(event, UUID.randomUUID())
    }

    private fun at(time: Duration) = clock.setTo(TestClock.START.plus(time))

    // 5 wrong codes per minute for one phone on one event

    @Test
    fun `should not be reached for a phone that typed no wrong code`() {
        assertThat(limit.isReached(villageFair, leasPhone)).isFalse()
    }

    @Test
    fun `should be reached for a phone after 5 wrong codes for an event`() {
        // Given
        givenWrongCodes(5, villageFair, leasPhone)

        // When
        val reached = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reached).isTrue()
    }

    @Test
    fun `should not be reached for a phone after 4 wrong codes for an event`() {
        givenWrongCodes(4, villageFair, leasPhone)

        val reached = limit.isReached(villageFair, leasPhone)

        assertThat(reached).isFalse()
    }

    @Test
    fun `should not be reached for another phone`() {
        givenWrongCodes(5, villageFair, leasPhone)

        val reached = limit.isReached(villageFair, tomsPhone)

        assertThat(reached).isFalse()
    }

    @Test
    fun `should not be reached for the same phone on another event`() {
        givenWrongCodes(5, summerFestival, leasPhone)

        val reached = limit.isReached(villageFair, leasPhone)

        assertThat(reached).isFalse()
    }

    @Test
    fun `should still be reached a second before the first of the 5 wrong codes of a phone is a minute old`() {
        // Given 5 wrong codes, 10 seconds apart, the first at 8:00:00
        givenWrongCodes(5, villageFair, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:00:59
        at(Duration.ofSeconds(59))
        val reached = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reached).isTrue()
    }

    @Test
    fun `should no longer be reached once the first of the 5 wrong codes of a phone is a minute old`() {
        // Given 5 wrong codes, 10 seconds apart, the first at 8:00:00
        givenWrongCodes(5, villageFair, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val reached = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reached).isFalse()
    }

    @Test
    fun `should give a phone its 5 tries back all at once after the minute`() {
        // Given 5 wrong codes, 10 seconds apart, the first at 8:00:00
        givenWrongCodes(5, villageFair, leasPhone, interval = Duration.ofSeconds(10))

        // When at 8:01:00, 4 more wrong codes, then a fifth
        at(Duration.ofMinutes(1))
        givenWrongCodes(4, villageFair, leasPhone)
        val reachedAfterFourMore = limit.isReached(villageFair, leasPhone)
        limit.countAWrongCode(villageFair, leasPhone)
        val reachedAfterFiveMore = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reachedAfterFourMore).isFalse()
        assertThat(reachedAfterFiveMore).isTrue()
    }

    @Test
    fun `should start the minute of a phone at its first wrong code, not when the limit was first asked`() {
        // Given the limit asked at 8:00:00, then 5 wrong codes at 8:00:30
        limit.isReached(villageFair, leasPhone)
        at(Duration.ofSeconds(30))
        givenWrongCodes(5, villageFair, leasPhone)

        // When at 8:01:29, then at 8:01:30
        at(Duration.ofSeconds(89))
        val reachedBeforeTheMinute = limit.isReached(villageFair, leasPhone)
        at(Duration.ofSeconds(90))
        val reachedAfterTheMinute = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reachedBeforeTheMinute).isTrue()
        assertThat(reachedAfterTheMinute).isFalse()
    }

    @Test
    fun `should not prolong the minute of a phone with the wrong codes counted while the limit is reached`() {
        // Given 5 wrong codes at 8:00:00, then 5 more at 8:00:30 while the limit is reached
        givenWrongCodes(5, villageFair, leasPhone)
        at(Duration.ofSeconds(30))
        givenWrongCodes(5, villageFair, leasPhone)

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val reached = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reached).isFalse()
    }

    @Test
    fun `should not take from the next minute the wrong codes counted while the limit is reached`() {
        // Given 5 wrong codes at 8:00:00, then 5 more at 8:00:30 while the limit is reached
        givenWrongCodes(5, villageFair, leasPhone)
        at(Duration.ofSeconds(30))
        givenWrongCodes(5, villageFair, leasPhone)

        // When at 8:01:00, 4 more wrong codes
        at(Duration.ofMinutes(1))
        givenWrongCodes(4, villageFair, leasPhone)
        val reached = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reached).isFalse()
    }

    // 30 wrong codes per minute for one event, from any phones

    @Test
    fun `should be reached for every phone, even a new one, after 30 wrong codes for an event from 30 phones`() {
        // Given
        givenWrongCodesFromAsManyPhones(30, villageFair)

        // When
        val reached = limit.isReached(villageFair, tomsPhone)

        // Then
        assertThat(reached).isTrue()
    }

    @Test
    fun `should not be reached after 29 wrong codes for an event from 29 phones`() {
        givenWrongCodesFromAsManyPhones(29, villageFair)

        val reached = limit.isReached(villageFair, tomsPhone)

        assertThat(reached).isFalse()
    }

    @Test
    fun `should not be reached for another event after 30 wrong codes for an event`() {
        givenWrongCodesFromAsManyPhones(30, summerFestival)

        val reached = limit.isReached(villageFair, tomsPhone)

        assertThat(reached).isFalse()
    }

    @Test
    fun `should still be reached a second before the first of the 30 wrong codes of an event is a minute old`() {
        // Given 30 wrong codes, a second apart, the first at 8:00:00
        givenWrongCodesFromAsManyPhones(30, villageFair, interval = Duration.ofSeconds(1))

        // When at 8:00:59
        at(Duration.ofSeconds(59))
        val reached = limit.isReached(villageFair, tomsPhone)

        // Then
        assertThat(reached).isTrue()
    }

    @Test
    fun `should no longer be reached once the first of the 30 wrong codes of an event is a minute old`() {
        // Given 30 wrong codes, a second apart, the first at 8:00:00
        givenWrongCodesFromAsManyPhones(30, villageFair, interval = Duration.ofSeconds(1))

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val reached = limit.isReached(villageFair, tomsPhone)

        // Then
        assertThat(reached).isFalse()
    }

    @Test
    fun `should not prolong the minute of an event with the wrong codes counted while the limit is reached`() {
        // Given 30 wrong codes at 8:00:00, then 5 more from another phone at 8:00:30 while the limit is reached
        givenWrongCodesFromAsManyPhones(30, villageFair)
        at(Duration.ofSeconds(30))
        givenWrongCodes(5, villageFair, leasPhone)

        // When at 8:01:00
        at(Duration.ofMinutes(1))
        val reached = limit.isReached(villageFair, leasPhone)

        // Then
        assertThat(reached).isFalse()
    }
}
