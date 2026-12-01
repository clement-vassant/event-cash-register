package com.massbath.eventcashregister.infrastructure.security

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.ResponseEntity
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.security.MessageDigest

data class LogInBody(
    val password: String,
)

@RestController
@RequestMapping(SecurityConfiguration.ORGANIZER_SESSION)
class OrganizerSessionController(
    private val organizer: OrganizerProperties,
) {
    private val securityContextRepository = HttpSessionSecurityContextRepository()

    @PostMapping
    fun logIn(
        @RequestBody body: LogInBody,
        request: HttpServletRequest,
        response: HttpServletResponse,
    ): ResponseEntity<Unit> {
        if (!isOrganizerPassword(body.password)) return ResponseEntity.status(401).build()

        // A fresh session id on login prevents session fixation.
        request.getSession(false)?.let { request.changeSessionId() }
        val context = SecurityContextHolder.createEmptyContext()
        context.authentication =
            UsernamePasswordAuthenticationToken.authenticated(ORGANIZER, null, listOf(SimpleGrantedAuthority("ROLE_ORGANIZER")))
        SecurityContextHolder.setContext(context)
        securityContextRepository.saveContext(context, request, response)
        return ResponseEntity.noContent().build()
    }

    @GetMapping
    fun session(): ResponseEntity<Unit> = ResponseEntity.noContent().build()

    // Constant-time comparison, so that response times do not leak how much of the password matched.
    private fun isOrganizerPassword(candidate: String): Boolean =
        candidate.isNotEmpty() && MessageDigest.isEqual(candidate.toByteArray(), organizer.password.toByteArray())

    companion object {
        private const val ORGANIZER = "organizer"
    }
}
