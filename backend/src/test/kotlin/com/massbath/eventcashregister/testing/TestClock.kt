package com.massbath.eventcashregister.testing

import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.ZoneId
import java.time.ZoneOffset

class TestClock(
    private var now: Instant = START,
) : Clock() {
    fun reset() {
        now = START
    }

    fun setTo(instant: Instant) {
        now = instant
    }

    fun advanceBy(duration: Duration) {
        now = now.plus(duration)
    }

    override fun instant(): Instant = now

    override fun getZone(): ZoneId = ZoneOffset.UTC

    override fun withZone(zone: ZoneId): Clock = this

    companion object {
        val START: Instant = Instant.parse("2027-06-14T08:00:00Z")
    }
}
