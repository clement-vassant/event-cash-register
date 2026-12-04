package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.springframework.security.oauth2.core.OAuth2Error
import org.springframework.security.oauth2.core.OAuth2ErrorCodes
import org.springframework.security.oauth2.core.OAuth2TokenValidator
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult
import org.springframework.security.oauth2.jwt.Jwt
import java.util.UUID

/** A session token acts for an organization: its subject must be an [OrganizationId], or the token is refused (401). */
class OrganizationSubject : OAuth2TokenValidator<Jwt> {
    override fun validate(token: Jwt): OAuth2TokenValidatorResult =
        if (organizationOf(token) != null) {
            OAuth2TokenValidatorResult.success()
        } else {
            OAuth2TokenValidatorResult.failure(
                OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "The session token does not act for an organization.", null),
            )
        }

    companion object {
        fun organizationOf(token: Jwt): OrganizationId? {
            val subject = token.subject ?: return null
            val id = runCatching { UUID.fromString(subject) }.getOrNull() ?: return null
            // UUID.fromString also reads shortened forms such as "1-2-3-4-5": only the canonical one is an id.
            return if (id.toString() == subject.lowercase()) OrganizationId(id) else null
        }
    }
}

/** The organization the logged-in organizer acts for; the token was checked by [OrganizationSubject] before reaching a controller. */
val Jwt.organization: OrganizationId
    get() = checkNotNull(OrganizationSubject.organizationOf(this)) { "The session token does not act for an organization" }
