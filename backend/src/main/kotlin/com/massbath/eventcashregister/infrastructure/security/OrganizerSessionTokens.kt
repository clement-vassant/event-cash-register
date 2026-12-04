package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.time.temporal.ChronoUnit

data class OrganizerSessionToken(
    val token: String,
    val expiresAt: Instant,
)

class OrganizerSessionTokens(
    private val encoder: JwtEncoder,
    private val clock: Clock,
) {
    fun issue(organization: OrganizationId): OrganizerSessionToken {
        // A JWT counts in whole seconds: the expiry given to the front is the one the token carries.
        val issuedAt = clock.instant().truncatedTo(ChronoUnit.SECONDS)
        val claims =
            JwtClaimsSet
                .builder()
                .subject(organization.value.toString())
                .issuedAt(issuedAt)
                .expiresAt(issuedAt.plus(LIFETIME))
                .claim(SCOPE_CLAIM, ORGANIZER_SCOPE)
                .build()
        val jwt = encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
        return OrganizerSessionToken(jwt.tokenValue, requireNotNull(jwt.expiresAt))
    }

    companion object {
        // Long enough for a whole event day, so that the organizer is not logged out in the middle of it.
        val LIFETIME: Duration = Duration.ofHours(12)
        const val SCOPE_CLAIM = "scope"
        const val ORGANIZER_SCOPE = "ORGANIZER"
    }
}
