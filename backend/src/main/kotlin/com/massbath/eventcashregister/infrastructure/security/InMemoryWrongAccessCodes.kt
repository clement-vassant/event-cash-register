package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.VolunteerDevice
import com.massbath.eventcashregister.domain.event.WrongAccessCodes
import java.time.Duration
import java.time.Instant
import java.util.concurrent.ConcurrentLinkedQueue

/**
 * Keeps the wrong access codes in memory: a restart forgets them, which only lets a phone try again a little sooner.
 * Only the last minute counts: each new wrong code forgets older ones, so the list stays short however long the server runs.
 */
class InMemoryWrongAccessCodes : WrongAccessCodes {
    private data class WrongCode(
        val event: EventId,
        val device: VolunteerDevice,
        val at: Instant,
    )

    // Several volunteers may type a code at the same time.
    private val typed = ConcurrentLinkedQueue<WrongCode>()

    override fun countSince(
        event: EventId,
        since: Instant,
    ): Int = typed.count { it.event == event && it.at.isAfter(since) }

    override fun countSince(
        event: EventId,
        device: VolunteerDevice,
        since: Instant,
    ): Int = typed.count { it.event == event && it.device == device && it.at.isAfter(since) }

    override fun record(
        event: EventId,
        device: VolunteerDevice,
        at: Instant,
    ) {
        typed.removeIf { it.at.isBefore(at.minus(REMEMBERED_FOR)) }
        typed.add(WrongCode(event, device, at))
    }

    private companion object {
        val REMEMBERED_FOR: Duration = Duration.ofMinutes(1)
    }
}
