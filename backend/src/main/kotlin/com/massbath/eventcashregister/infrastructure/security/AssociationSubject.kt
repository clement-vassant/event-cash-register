package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.association.AssociationId
import org.springframework.security.oauth2.core.OAuth2Error
import org.springframework.security.oauth2.core.OAuth2ErrorCodes
import org.springframework.security.oauth2.core.OAuth2TokenValidator
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult
import org.springframework.security.oauth2.jwt.Jwt
import java.util.UUID

/** On the organizer's routes, a session token acts for an association: its subject must be an [AssociationId], or it is refused (401). */
class AssociationSubject : OAuth2TokenValidator<Jwt> {
    override fun validate(token: Jwt): OAuth2TokenValidatorResult =
        if (associationOf(token) != null) {
            OAuth2TokenValidatorResult.success()
        } else {
            OAuth2TokenValidatorResult.failure(
                OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "The session token does not act for an association.", null),
            )
        }

    companion object {
        fun associationOf(token: Jwt): AssociationId? {
            val subject = token.subject ?: return null
            val id = runCatching { UUID.fromString(subject) }.getOrNull() ?: return null
            // UUID.fromString also reads shortened forms such as "1-2-3-4-5": only the canonical one is an id.
            return if (id.toString() == subject.lowercase()) AssociationId(id) else null
        }
    }
}

/** The association the logged-in organizer acts for; the token was checked by [AssociationSubject] before reaching a controller. */
val Jwt.association: AssociationId
    get() = checkNotNull(AssociationSubject.associationOf(this)) { "The session token does not act for an association" }
