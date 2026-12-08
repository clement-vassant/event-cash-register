package com.massbath.eventcashregister.infrastructure.security

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.springframework.http.HttpMethod
import org.springframework.http.HttpStatus
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher
import org.springframework.web.filter.OncePerRequestFilter
import tools.jackson.databind.json.JsonMapper
import java.util.UUID

/**
 * Stands in front of the entry into a cash register: once [limit] is reached it answers 429 without asking the stand,
 * even for the right code, and it counts as a wrong code every entry answered 400, an unreadable body included.
 * The phone is known by its `X-Device-Id` header, as a filter cannot read the body before the controller does.
 */
class WrongAccessCodeLimitFilter(
    private val limit: WrongAccessCodeLimit,
    private val jsonMapper: JsonMapper,
) : OncePerRequestFilter() {
    // An event id that is no UUID opens nothing: the controller refuses it.
    override fun shouldNotFilter(request: HttpServletRequest): Boolean = eventIdOf(request) == null

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        chain: FilterChain,
    ) {
        val eventId = eventIdOf(request) ?: return chain.doFilter(request, response)
        val deviceId = request.getHeader(DEVICE_ID_HEADER).toUuidOrNull()
        if (deviceId == null) {
            log.info("Refused with 400: entry into the cash register of event {} without a phone id", eventId)
            return response.writeProblem(
                jsonMapper,
                request,
                HttpStatus.BAD_REQUEST,
                "Bad Request",
                "The $DEVICE_ID_HEADER header must carry the id of the phone.",
            )
        }
        if (!limit.allowsATry(eventId, deviceId)) {
            // May be someone guessing the code.
            log.warn("Refused with 429 [{}]: {}", TOO_MANY_WRONG_ACCESS_CODES, TRY_AGAIN_IN_A_MINUTE)
            return response.writeProblem(
                jsonMapper,
                request,
                HttpStatus.TOO_MANY_REQUESTS,
                "Too many wrong access codes",
                TRY_AGAIN_IN_A_MINUTE,
                listOf(TOO_MANY_WRONG_ACCESS_CODES),
            )
        }
        chain.doFilter(request, response)
        if (response.status != HttpStatus.BAD_REQUEST.value()) limit.givenBack(eventId, deviceId)
    }

    // The matcher of Spring Security rather than a pattern of our own on the raw URI, which an encoded path would get round.
    private fun eventIdOf(request: HttpServletRequest): UUID? =
        ENTRY
            .matcher(request)
            .takeIf { it.isMatch }
            ?.variables
            ?.get(EVENT_ID)
            .toUuidOrNull()

    private fun String?.toUuidOrNull(): UUID? = this?.let { runCatching { UUID.fromString(it) }.getOrNull() }

    companion object {
        private const val DEVICE_ID_HEADER = "X-Device-Id"
        private const val EVENT_ID = "eventId"
        private const val TOO_MANY_WRONG_ACCESS_CODES = "TOO_MANY_WRONG_ACCESS_CODES"
        private const val TRY_AGAIN_IN_A_MINUTE = "Too many wrong access codes were typed: try again in a minute."
        private val ENTRY =
            PathPatternRequestMatcher
                .withDefaults()
                .matcher(HttpMethod.POST, "${SecurityConfiguration.CASH_REGISTERS}/{$EVENT_ID}/session")
        private val log = LoggerFactory.getLogger(WrongAccessCodeLimitFilter::class.java)
    }
}
