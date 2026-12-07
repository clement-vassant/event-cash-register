package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import java.time.Instant

data class VolunteerSession(
    val token: String,
    val expiresAt: Instant,
) {
    // Masked so that the token never ends up in logs or error messages.
    override fun toString(): String = "VolunteerSession(token=****, expiresAt=$expiresAt)"
}

/** Opens the sessions that keep a volunteer in the cash register of an event without typing its code again. */
@SecondaryPort
interface VolunteerSessions {
    fun open(event: EventId): VolunteerSession
}
