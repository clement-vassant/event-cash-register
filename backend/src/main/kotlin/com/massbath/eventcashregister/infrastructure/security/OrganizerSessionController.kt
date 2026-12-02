package com.massbath.eventcashregister.infrastructure.security

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.http.HttpStatus
import org.springframework.http.ProblemDetail
import org.springframework.http.ResponseEntity
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken
import org.springframework.security.core.authority.SimpleGrantedAuthority
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.web.context.HttpSessionSecurityContextRepository
import org.springframework.security.web.csrf.CookieCsrfTokenRepository
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy
import org.springframework.security.web.csrf.CsrfToken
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

    // Same cookie repository as the one csrf { spa() } sets up: a new token after login, as Spring's own login does.
    private val csrfRenewal = CsrfAuthenticationStrategy(CookieCsrfTokenRepository.withHttpOnlyFalse())

    @PostMapping
    fun logIn(
        @RequestBody body: LogInBody,
        request: HttpServletRequest,
        response: HttpServletResponse,
    ): ResponseEntity<Any> {
        if (!isOrganizerPassword(body.password)) return ResponseEntity.of(wrongPassword()).build()

        // A fresh session id on login prevents session fixation.
        request.getSession(false)?.let { request.changeSessionId() }
        val authentication =
            UsernamePasswordAuthenticationToken.authenticated(ORGANIZER, null, listOf(SimpleGrantedAuthority("ROLE_ORGANIZER")))
        val context = SecurityContextHolder.createEmptyContext()
        context.authentication = authentication
        SecurityContextHolder.setContext(context)
        securityContextRepository.saveContext(context, request, response)
        csrfRenewal.onAuthentication(authentication, request, response)
        // The renewed token is deferred too: reading it writes the new XSRF-TOKEN cookie.
        (request.getAttribute(CsrfToken::class.java.name) as CsrfToken?)?.token
        return ResponseEntity.noContent().build()
    }

    @GetMapping
    fun session(): ResponseEntity<Unit> = ResponseEntity.noContent().build()

    private fun wrongPassword(): ProblemDetail =
        ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "The organizer password does not match.").apply {
            title = "Wrong organizer password"
        }

    // Constant-time comparison, so that response times do not leak how much of the password matched.
    private fun isOrganizerPassword(candidate: String): Boolean =
        candidate.isNotEmpty() && MessageDigest.isEqual(candidate.toByteArray(), organizer.password.toByteArray())

    companion object {
        private const val ORGANIZER = "organizer"
    }
}
