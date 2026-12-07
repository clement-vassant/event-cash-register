package com.massbath.eventcashregister.infrastructure.security

import org.springframework.security.oauth2.jose.jws.MacAlgorithm
import org.springframework.security.oauth2.jwt.JwsHeader
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.oauth2.jwt.JwtClaimsSet
import org.springframework.security.oauth2.jwt.JwtEncoder
import org.springframework.security.oauth2.jwt.JwtEncoderParameters
import java.time.Clock
import java.time.Duration
import java.time.temporal.ChronoUnit

/** The organizer and the volunteer session tokens share their signing key and their lifetime: their scope tells them apart. */
object SessionTokens {
    // Long enough for a whole event day, so that nobody is logged out in the middle of it.
    val LIFETIME: Duration = Duration.ofHours(12)
    const val SCOPE_CLAIM = "scope"
    const val ORGANIZER_SCOPE = "ORGANIZER"
    const val VOLUNTEER_SCOPE = "VOLUNTEER"
}

internal fun JwtEncoder.signSession(
    subject: String,
    scope: String,
    clock: Clock,
): Jwt {
    // A JWT counts in whole seconds: the expiry given to the front is the one the token carries.
    val issuedAt = clock.instant().truncatedTo(ChronoUnit.SECONDS)
    val claims =
        JwtClaimsSet
            .builder()
            .subject(subject)
            .issuedAt(issuedAt)
            .expiresAt(issuedAt.plus(SessionTokens.LIFETIME))
            .claim(SessionTokens.SCOPE_CLAIM, scope)
            .build()
    return encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
}

fun Jwt.hasScope(scope: String): Boolean = getClaimAsString(SessionTokens.SCOPE_CLAIM) == scope
