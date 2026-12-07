package com.massbath.eventcashregister.infrastructure.security

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.authorization.AuthorizationDecision
import org.springframework.security.authorization.AuthorizationManager
import org.springframework.security.core.AuthenticationException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.security.web.access.AccessDeniedHandler
import org.springframework.security.web.access.intercept.RequestAuthorizationContext
import tools.jackson.databind.json.JsonMapper

/**
 * Lets in the volunteer session of the very cash register the request is for, whose event is the [eventIdVariable] of the path:
 * neither the session of another cash register nor the organizer's.
 */
internal fun volunteerOfTheCashRegister(eventIdVariable: String): AuthorizationManager<RequestAuthorizationContext> =
    AuthorizationManager<RequestAuthorizationContext> { authentication, context ->
        val session = authentication.get()?.principal as? Jwt
        val eventId = context.variables[eventIdVariable]
        AuthorizationDecision(
            session != null &&
                session.hasScope(SessionTokens.VOLUNTEER_SCOPE) &&
                eventId != null &&
                session.subject.equals(eventId, ignoreCase = true),
        )
    }

/**
 * Answers 401 to any session the cash register refuses, whether missing, expired, forged, or valid but not for this
 * cash register: the front reads a 401 as a reason to ask for the volunteer access code again.
 */
class VolunteerSessionRequired(
    private val jsonMapper: JsonMapper,
) : AuthenticationEntryPoint,
    AccessDeniedHandler {
    override fun commence(
        request: HttpServletRequest,
        response: HttpServletResponse,
        authException: AuthenticationException,
    ) = refuse(request, response, authException.message)

    override fun handle(
        request: HttpServletRequest,
        response: HttpServletResponse,
        accessDeniedException: AccessDeniedException,
    ) = refuse(request, response, "the session does not open this cash register")

    private fun refuse(
        request: HttpServletRequest,
        response: HttpServletResponse,
        reason: String?,
    ) {
        // The reason says why a token was refused (expired, bad signature…), never the token itself.
        log.warn("Volunteer session refused on {} {}: {}", request.method, request.requestURI, reason)
        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
        response.writeProblem(
            jsonMapper,
            request,
            HttpStatus.UNAUTHORIZED,
            "Volunteer session required",
            "Type the volunteer access code to use this cash register.",
        )
    }

    private companion object {
        val log = LoggerFactory.getLogger(VolunteerSessionRequired::class.java)
    }
}
