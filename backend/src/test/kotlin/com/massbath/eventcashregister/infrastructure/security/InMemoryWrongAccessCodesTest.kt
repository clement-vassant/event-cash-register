package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.VolunteerDevice
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.Instant
import java.util.UUID

class InMemoryWrongAccessCodesTest {
    private val wrongCodes = InMemoryWrongAccessCodes()

    private val villageFair = EventId.generate()
    private val summerFestival = EventId.generate()
    private val leasPhone = VolunteerDevice(UUID.fromString("3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13"))
    private val tomsPhone = VolunteerDevice(UUID.fromString("b81e4d07-2c6a-4f39-9e5d-7a0c3b6f1e28"))

    private val eight = Instant.parse("2027-06-14T08:00:00Z")

    @Test
    fun `should count the wrong codes typed on a phone for an event, and only those`() {
        // Given
        wrongCodes.record(villageFair, leasPhone, eight)
        wrongCodes.record(villageFair, leasPhone, eight.plusSeconds(10))
        wrongCodes.record(villageFair, tomsPhone, eight.plusSeconds(20))
        wrongCodes.record(summerFestival, leasPhone, eight.plusSeconds(30))

        // When
        val count = wrongCodes.countSince(villageFair, leasPhone, eight.minusSeconds(1))

        // Then
        assertThat(count).isEqualTo(2)
    }

    @Test
    fun `should count the wrong codes typed for an event from every phone`() {
        // Given
        wrongCodes.record(villageFair, leasPhone, eight)
        wrongCodes.record(villageFair, tomsPhone, eight.plusSeconds(10))
        wrongCodes.record(summerFestival, leasPhone, eight.plusSeconds(20))

        // When
        val count = wrongCodes.countSince(villageFair, eight.minusSeconds(1))

        // Then
        assertThat(count).isEqualTo(2)
    }

    @Test
    fun `should not count a wrong code typed at the very instant the count starts from`() {
        // Given
        wrongCodes.record(villageFair, leasPhone, eight)
        wrongCodes.record(villageFair, leasPhone, eight.plusSeconds(1))

        // When / Then
        assertThat(wrongCodes.countSince(villageFair, leasPhone, eight)).isEqualTo(1)
        assertThat(wrongCodes.countSince(villageFair, eight)).isEqualTo(1)
    }

    @Test
    fun `should count no wrong code for an event nobody tried`() {
        assertThat(wrongCodes.countSince(villageFair, eight)).isZero()
        assertThat(wrongCodes.countSince(villageFair, leasPhone, eight)).isZero()
    }

    @Test
    fun `should forget the wrong codes older than a minute once a new one is typed`() {
        // Given
        wrongCodes.record(villageFair, leasPhone, eight)

        // When
        wrongCodes.record(villageFair, tomsPhone, eight.plusSeconds(61))

        // Then
        assertThat(wrongCodes.countSince(villageFair, eight.minusSeconds(1))).isEqualTo(1)
    }
}
