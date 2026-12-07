package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.application.checkout.VolunteerSession
import com.massbath.eventcashregister.application.checkout.VolunteerSessions
import com.massbath.eventcashregister.domain.event.EventId
import org.springframework.security.oauth2.jwt.JwtEncoder
import java.time.Clock

/** A volunteer session is a token whose subject is the event: it opens the cash register of that event only. */
class VolunteerSessionTokens(
    private val encoder: JwtEncoder,
    private val clock: Clock,
) : VolunteerSessions {
    override fun open(event: EventId): VolunteerSession {
        val jwt = encoder.signSession(event.value.toString(), SessionTokens.VOLUNTEER_SCOPE, clock)
        return VolunteerSession(jwt.tokenValue, requireNotNull(jwt.expiresAt))
    }
}
