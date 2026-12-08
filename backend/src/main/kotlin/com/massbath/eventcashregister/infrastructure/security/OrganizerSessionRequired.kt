package com.massbath.eventcashregister.infrastructure.security

import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ProblemDetail
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.core.AuthenticationException
import org.springframework.security.web.AuthenticationEntryPoint
import org.springframework.security.web.access.AccessDeniedHandler
import tools.jackson.databind.json.JsonMapper
import java.net.URI

// Spring Security answers before any controller, so it writes the problem details itself.
internal fun HttpServletResponse.writeProblem(
    jsonMapper: JsonMapper,
    request: HttpServletRequest,
    status: HttpStatus,
    title: String,
    detail: String,
    errors: List<String> = emptyList(),
) {
    val problem =
        ProblemDetail.forStatusAndDetail(status, detail).apply {
            this.title = title
            instance = URI.create(request.requestURI)
            if (errors.isNotEmpty()) setProperty("errors", errors)
        }
    this.status = status.value()
    contentType = MediaType.APPLICATION_PROBLEM_JSON_VALUE
    jsonMapper.writeValue(outputStream, problem)
}

class OrganizerSessionRequired(
    private val jsonMapper: JsonMapper,
) : AuthenticationEntryPoint {
    override fun commence(
        request: HttpServletRequest,
        response: HttpServletResponse,
        authException: AuthenticationException,
    ) {
        // The reason says why a token was refused (expired, bad signature…), never the token itself.
        log.warn("Organizer session refused on {} {}: {}", request.method, request.requestURI, authException.message)
        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer")
        response.writeProblem(
            jsonMapper,
            request,
            HttpStatus.UNAUTHORIZED,
            "Organizer session required",
            "Log in as the organizer to use this resource.",
        )
    }

    private companion object {
        val log = LoggerFactory.getLogger(OrganizerSessionRequired::class.java)
    }
}

class OrganizerAccessRequired(
    private val jsonMapper: JsonMapper,
) : AccessDeniedHandler {
    override fun handle(
        request: HttpServletRequest,
        response: HttpServletResponse,
        accessDeniedException: AccessDeniedException,
    ) {
        log.warn("Organizer access refused on {} {}: {}", request.method, request.requestURI, accessDeniedException.message)
        response.writeProblem(
            jsonMapper,
            request,
            HttpStatus.FORBIDDEN,
            "Organizer access required",
            "Only the organizer may use this resource.",
        )
    }

    private companion object {
        val log = LoggerFactory.getLogger(OrganizerAccessRequired::class.java)
    }
}
