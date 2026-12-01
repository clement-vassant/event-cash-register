package com.massbath.eventcashregister.infrastructure.security

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.security.web.csrf.CsrfToken
import org.springframework.web.filter.OncePerRequestFilter

// Spring defers the CSRF token: without reading it, a visitor would never get the XSRF-TOKEN cookie
// and the very first login (or a login right after logging out) would be refused with 403.
class CsrfCookieFilter : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        filterChain: FilterChain,
    ) {
        (request.getAttribute(CsrfToken::class.java.name) as CsrfToken?)?.token
        filterChain.doFilter(request, response)
    }
}
