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
 * Adds the event a volunteer session acts for to the log lines of its request, once Spring Security has checked its token.
 * [com.massbath.eventcashregister.infrastructure.observability.RequestLogging] clears it when the request ends.
 */
class EventInLogs : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val session = SecurityContextHolder.getContext().authentication?.principal as? Jwt
        session
            ?.takeIf { it.hasScope(SessionTokens.VOLUNTEER_SCOPE) }
            ?.subject
            ?.let { MDC.put(LogContext.EVENT, it) }
        chain.doFilter(request, response)
    }
}
