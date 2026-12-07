package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.application.checkout.VolunteerSession
import com.massbath.eventcashregister.application.checkout.VolunteerSessions
import com.massbath.eventcashregister.domain.event.EventId
import java.time.Clock
import java.time.Duration

/** Opens volunteer sessions without signing anything, and keeps which cash register each one was opened for. */
class InMemoryVolunteerSessions(
    private val clock: Clock,
) : VolunteerSessions {
    private val opened = mutableListOf<Pair<EventId, VolunteerSession>>()

    override fun open(event: EventId): VolunteerSession {
        val session = VolunteerSession("volunteer-session-${opened.size + 1}", clock.instant().plus(LIFETIME))
        opened += event to session
        return session
    }

    fun openedFor(event: EventId): List<VolunteerSession> = opened.filter { (cashRegister, _) -> cashRegister == event }.map { it.second }

    fun all(): List<VolunteerSession> = opened.map { it.second }

    private companion object {
        val LIFETIME: Duration = Duration.ofHours(12)
    }
}
