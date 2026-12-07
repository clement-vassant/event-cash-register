package com.massbath.eventcashregister.infrastructure.observability

import com.massbath.eventcashregister.infrastructure.api.IntegrationTest
import com.massbath.eventcashregister.infrastructure.persistence.ASSOCIATION_ID
import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_PASSWORD
import org.assertj.core.api.Assertions.assertThat
import org.hamcrest.Matchers.containsString
import org.hamcrest.Matchers.matchesPattern
import org.hamcrest.Matchers.not
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import org.springframework.boot.test.system.CapturedOutput
import org.springframework.boot.test.system.OutputCaptureExtension
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import java.time.Duration

@ExtendWith(OutputCaptureExtension::class)
class LoggingIntegrationTest : IntegrationTest() {
    private val unknownEvent = "/api/events/00000000-0000-0000-0000-000000000000"

    private fun logIn(password: String) =
        mockMvc.post("/api/organizer/session") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"password": "$password"}"""
        }

    /** Prepares an event and returns its address. */
    private fun givenAnEvent(token: String): String {
        val id =
            mockMvc
                .post("/api/events") {
                    with(bearer(token))
                    contentType = MediaType.APPLICATION_JSON
                    content = """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""
                }.andExpect { status { isCreated() } }
                .body()
                .get("id")
                .asString()
        return "/api/events/$id"
    }

    @Test
    fun `should log each request with its status and duration`(output: CapturedOutput) {
        mockMvc.get(unknownEvent) { with(bearer(logInAsOrganizer())) }

        assertThat(output).containsPattern("GET $unknownEvent -> 404 in \\d+ ms")
    }

    @Test
    fun `should give each request an id, in its response and on each of its log lines`(output: CapturedOutput) {
        val requestId =
            mockMvc
                .get(unknownEvent) { with(bearer(logInAsOrganizer())) }
                .andExpect { header { exists(LogContext.REQUEST_ID_HEADER) } }
                .andReturn()
                .response
                .getHeader(LogContext.REQUEST_ID_HEADER)

        assertThat(output).contains("request=$requestId")
        assertThat(output.lines().filter { it.contains("request=$requestId") })
            .anyMatch { it.contains("EVENT_NOT_FOUND") }
            .anyMatch { it.contains("GET $unknownEvent -> 404") }
    }

    @Test
    fun `should keep the request id given by the caller`(output: CapturedOutput) {
        mockMvc
            .get(unknownEvent) {
                with(bearer(logInAsOrganizer()))
                header(LogContext.REQUEST_ID_HEADER, "front-1234")
            }.andExpect { header { string(LogContext.REQUEST_ID_HEADER, "front-1234") } }

        assertThat(output).contains("request=front-1234")
    }

    @Test
    fun `should not take a request id that could forge log lines`(output: CapturedOutput) {
        mockMvc
            .get(unknownEvent) {
                with(bearer(logInAsOrganizer()))
                header(LogContext.REQUEST_ID_HEADER, "forged INFO Organizer logged in")
            }.andExpect { header { string(LogContext.REQUEST_ID_HEADER, matchesPattern("[0-9a-f-]{36}")) } }

        assertThat(output).doesNotContain("forged")
    }

    @Test
    fun `should log the association a request acts for`(output: CapturedOutput) {
        mockMvc.get("/api/events") { with(bearer(logInAsOrganizer())) }

        assertThat(output.lines()).anyMatch { it.contains("association=$ASSOCIATION_ID") && it.contains("GET /api/events -> 200") }
    }

    @Test
    fun `should log a refusal of the domain with its codes, without stack trace`(output: CapturedOutput) {
        mockMvc.get(unknownEvent) { with(bearer(logInAsOrganizer())) }

        assertThat(output).contains("Refused with 404 [EVENT_NOT_FOUND]")
        assertThat(output).doesNotContain("\tat ")
    }

    @Test
    fun `should answer an unexpected error with a 500 problem, and log its stack trace`(output: CapturedOutput) {
        // Given
        val token = logInAsOrganizer()
        val event = givenAnEvent(token)
        anotherOrganizer.changeTheEventAfterTheNextRead { error("The database is unreachable") }

        // When
        mockMvc.get(event) { with(bearer(token)) }.andExpect {
            status { isInternalServerError() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Unexpected error") }
            jsonPath("$.detail") { value(not(containsString("database"))) }
        }

        // Then
        assertThat(output).contains("Unexpected error", "java.lang.IllegalStateException", "\tat ")
        assertThat(output).containsPattern("GET $event -> 500 in \\d+ ms")
    }

    @Test
    fun `should log the organizer logging in, without the password nor the session token`(output: CapturedOutput) {
        val token = logInAsOrganizer()

        assertThat(output).contains("Organizer logged in to association $ASSOCIATION_ID")
        assertThat(output).doesNotContain(ORGANIZER_PASSWORD).doesNotContain(token)
    }

    @Test
    fun `should log a refused login, without the password tried`(output: CapturedOutput) {
        logIn("winter-festival-2027").andExpect { status { isUnauthorized() } }

        assertThat(output).contains("Organizer login refused: wrong password")
        assertThat(output).doesNotContain("winter-festival-2027")
    }

    @Test
    fun `should log why a session token was refused, without the token`(output: CapturedOutput) {
        // Given
        val token = logInAsOrganizer()

        // When
        clock.advanceBy(Duration.ofHours(12).plusSeconds(1))
        mockMvc.get(unknownEvent) { with(bearer(token)) }.andExpect { status { isUnauthorized() } }

        // Then
        assertThat(output).contains("Organizer session refused on GET $unknownEvent", "expired")
        assertThat(output).doesNotContain(token)
    }
}
