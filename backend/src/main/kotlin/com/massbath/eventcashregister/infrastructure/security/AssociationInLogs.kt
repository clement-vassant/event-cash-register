package com.massbath.eventcashregister.infrastructure.security

import com.massbath.eventcashregister.infrastructure.observability.LogContext
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.MDC
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.filter.OncePerRequestFilter

/**
 * Adds the association a request acts for to its log lines, once Spring Security has checked its session token.
 * [com.massbath.eventcashregister.infrastructure.observability.RequestLogging] clears it when the request ends.
 */
class AssociationInLogs : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val session = SecurityContextHolder.getContext().authentication?.principal as? Jwt
        // The subject of a volunteer session is an event, never an association.
        session
            ?.takeIf { it.hasScope(SessionTokens.ORGANIZER_SCOPE) }
            ?.let(AssociationSubject::associationOf)
            ?.let { MDC.put(LogContext.ASSOCIATION, it.value.toString()) }
        chain.doFilter(request, response)
    }
}
