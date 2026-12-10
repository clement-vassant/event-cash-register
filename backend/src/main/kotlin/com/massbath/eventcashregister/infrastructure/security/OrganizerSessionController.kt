package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.domain.association.AssociationId
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.security.MessageDigest

data class LogInBody(
    val password: String,
)

@RestController
@RequestMapping(SecurityConfiguration.ORGANIZER_SESSION)
class OrganizerSessionController(
    private val organizer: OrganizerProperties,
    private val tokens: OrganizerSessionTokens,
) {
    @PostMapping
    @ResponseStatus(HttpStatus.OK)
    fun logIn(
        @RequestBody body: LogInBody,
    ): ResponseEntity<Any> {
        if (!isOrganizerPassword(body.password)) {
            log.warn("Organizer login refused: wrong password")
            return ResponseEntity.of(wrongPassword()).build()
        }
        val association = AssociationId(organizer.associationId)
        val session = tokens.issue(association)
        log.info("Organizer logged in to association {}, session until {}", association.value, session.expiresAt)
        return ResponseEntity.ok(session)
    }

    private fun wrongPassword(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "The organizer password does not match.").apply {
            title = "Wrong organizer password"
        }

    // Constant-time comparison, so that response times do not leak how much of the password matched.
    private fun isOrganizerPassword(candidate: String): Boolean =
        candidate.isNotEmpty() && MessageDigest.isEqual(candidate.toByteArray(), organizer.password.toByteArray())

    private companion object {
        val log = LoggerFactory.getLogger(OrganizerSessionController::class.java)
    }
}
