package com.massbath.eventcashregister.infrastructure.security

import org.springframework.boot.context.properties.ConfigurationProperties
import java.util.UUID

@ConfigurationProperties("organizer")
data class OrganizerProperties(
    val password: String,
    val tokenSecret: String,
    // The organization the organizer logs in to; until organizations have accounts of their own, there is one, set at deployment.
    val organizationId: UUID,
) {
    init {
        require(password.isNotBlank()) { "ORGANIZER_PASSWORD must not be blank: nobody could log in as the organizer" }
        // HS256 needs a key at least as long as its 256-bit hash (RFC 7518, section 3.2).
        require(tokenSecret.toByteArray().size >= MINIMUM_TOKEN_SECRET_BYTES) {
            "ORGANIZER_TOKEN_SECRET must be at least $MINIMUM_TOKEN_SECRET_BYTES bytes long to sign the organizer session tokens"
        }
    }

    companion object {
        private const val MINIMUM_TOKEN_SECRET_BYTES = 32
    }
}
