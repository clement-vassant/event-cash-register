package com.massbath.eventcashregister.infrastructure.observability

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.slf4j.MDC
import org.springframework.core.Ordered
import org.springframework.core.annotation.Order
import org.springframework.stereotype.Component
import org.springframework.web.filter.OncePerRequestFilter
import java.util.UUID
import java.util.concurrent.TimeUnit

/** The keys every log line of a request carries, so that its lines can be found together. */
object LogContext {
    const val REQUEST_ID = "requestId"
    const val ASSOCIATION = "association"
    const val EVENT = "event"
    const val REQUEST_ID_HEADER = "X-Request-Id"
}

/**
 * Logs one line per request (method, path, status, duration) and gives the request an id, in its logs and in the
 * `X-Request-Id` response header. Runs before Spring Security, so that refused requests are logged too.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RequestLogging : OncePerRequestFilter() {
    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val requestId = request.getHeader(LogContext.REQUEST_ID_HEADER)?.takeIf { SAFE_REQUEST_ID.matches(it) } ?: newRequestId()
        MDC.put(LogContext.REQUEST_ID, requestId)
        response.setHeader(LogContext.REQUEST_ID_HEADER, requestId)
        val startedAt = System.nanoTime()
        var failed = false
        try {
            chain.doFilter(request, response)
        } catch (failure: Throwable) {
            failed = true
            throw failure
        } finally {
            val status = if (failed) HttpServletResponse.SC_INTERNAL_SERVER_ERROR else response.status
            val tookMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedAt)
            val line = "{} {} -> {} in {} ms"
            // The health check is polled every few seconds by Docker: at INFO, it would bury every other line.
            if (request.requestURI == HEALTH) {
                log.debug(line, request.method, request.requestURI, status, tookMs)
            } else {
                log.info(line, request.method, request.requestURI, status, tookMs)
            }
            MDC.remove(LogContext.REQUEST_ID)
            MDC.remove(LogContext.ASSOCIATION)
            MDC.remove(LogContext.EVENT)
        }
    }

    private fun newRequestId() = UUID.randomUUID().toString()

    private companion object {
        val log = LoggerFactory.getLogger(RequestLogging::class.java)
        const val HEALTH = "/actuator/health"

        // A caller may give its own id (a proxy, the front) to follow a request across services; anything else
        // could forge log lines, such as a line break.
        val SAFE_REQUEST_ID = Regex("[A-Za-z0-9._-]{1,64}")
    }
}
