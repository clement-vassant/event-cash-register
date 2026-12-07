package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.association.AssociationId
import org.springframework.security.oauth2.jwt.JwtEncoder
import java.time.Clock
import java.time.Instant

data class OrganizerSessionToken(
    val token: String,
    val expiresAt: Instant,
)

class OrganizerSessionTokens(
    private val encoder: JwtEncoder,
    private val clock: Clock,
) {
    fun issue(association: AssociationId): OrganizerSessionToken {
        val jwt = encoder.signSession(association.value.toString(), SessionTokens.ORGANIZER_SCOPE, clock)
        return OrganizerSessionToken(jwt.tokenValue, requireNotNull(jwt.expiresAt))
    }
}
