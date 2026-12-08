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
import java.util.UUID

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

    /**
     * Prepares an event with [volunteerAccessCode], puts a lemonade on its menu, opens its stand and returns its id.
     * The tests take six-digit codes, so that no random id in the output can contain them by chance.
     */
    private fun givenAnOpenStand(
        organizer: String,
        volunteerAccessCode: String,
    ): String {
        val event =
            mockMvc
                .post("/api/events") {
                    with(bearer(organizer))
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {"name": "Village fair", "date": "2027-06-14",
                         "cashFloatCents": 15000, "volunteerAccessCode": "$volunteerAccessCode"}
                        """
                }.andExpect { status { isCreated() } }
                .body()
                .link("self")
        val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
        follow(follow(event, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
        follow(follow(event, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }
        return event.href.substringAfterLast('/')
    }

    private fun enterTheCashRegister(
        eventId: String,
        accessCode: String,
    ) = mockMvc.post("/api/cash-registers/$eventId/session") {
        header("X-Device-Id", "3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13")
        contentType = MediaType.APPLICATION_JSON
        content = """{"accessCode": "$accessCode"}"""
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

    @Test
    fun `should log a volunteer entering a cash register, without the access code nor the session token`(output: CapturedOutput) {
        // Given
        val eventId = givenAnOpenStand(logInAsOrganizer(), volunteerAccessCode = "730629")

        // When
        val token =
            enterTheCashRegister(eventId, "730629")
                .andExpect { status { isOk() } }
                .body()
                .get("token")
                .asString()

        // Then
        assertThat(output).contains("Volunteer entered the cash register of event $eventId")
        assertThat(output).doesNotContain("730629").doesNotContain(token)
    }

    @Test
    fun `should log a wrong code refused, without the code typed`(output: CapturedOutput) {
        val eventId = givenAnOpenStand(logInAsOrganizer(), volunteerAccessCode = "730629")

        enterTheCashRegister(eventId, "915742").andExpect { status { isBadRequest() } }

        assertThat(output).contains("Refused with 400 [WRONG_VOLUNTEER_ACCESS_CODE]")
        assertThat(output).doesNotContain("915742").doesNotContain("730629")
    }

    @Test
    fun `should log an entry refused for too many wrong codes as a warning, without the code typed`(output: CapturedOutput) {
        // Given
        val eventId = givenAnOpenStand(logInAsOrganizer(), volunteerAccessCode = "730629")
        repeat(5) { enterTheCashRegister(eventId, "915742").andExpect { status { isBadRequest() } } }

        // When
        enterTheCashRegister(eventId, "730629").andExpect { status { isTooManyRequests() } }

        // Then
        val refusalLines = output.lines().filter { it.contains("Refused with 429 [TOO_MANY_WRONG_ACCESS_CODES]") }
        assertThat(refusalLines).hasSize(1)
        assertThat(refusalLines.single()).contains("WARN")
        assertThat(output).doesNotContain("915742").doesNotContain("730629")
    }

    @Test
    fun `should log the event a volunteer session acts for, never as an association`(output: CapturedOutput) {
        // Given
        val eventId = givenAnOpenStand(logInAsOrganizer(), volunteerAccessCode = "730629")
        val token =
            enterTheCashRegister(eventId, "730629")
                .andExpect { status { isOk() } }
                .body()
                .get("token")
                .asString()

        // When
        mockMvc.get("/api/cash-registers/$eventId") { with(bearer(token)) }.andExpect { status { isOk() } }

        // Then
        assertThat(output.lines()).anyMatch { it.contains("event=$eventId") && it.contains("GET /api/cash-registers/$eventId -> 200") }
        assertThat(output).doesNotContain("association=$eventId")
    }

    @Test
    fun `should log an order paid once, with its payment method, its event and its sale id`(output: CapturedOutput) {
        // Given a volunteer in the cash register, with an order of one lemonade
        val eventId = givenAnOpenStand(logInAsOrganizer(), volunteerAccessCode = "730629")
        val token =
            enterTheCashRegister(eventId, "730629")
                .andExpect { status { isOk() } }
                .body()
                .get("token")
                .asString()
        val cashRegister = mockMvc.get("/api/cash-registers/$eventId") { with(bearer(token)) }.body()
        val lemonadeId =
            cashRegister
                .get("menu")
                .first()
                .get("id")
                .asString()
        val order = """{"quantities": {"$lemonadeId": 1}, "cups": 0}"""
        val payAnOrderInCash = follow(cashRegister.link("takeAnOrder"), token, order).body().link("payAnOrderInCash")
        val saleId = UUID.randomUUID()

        // When
        follow(payAnOrderInCash, token, """{"saleId": "$saleId", "quantities": {"$lemonadeId": 1}, "cups": 0}""")
            .andExpect { status { isCreated() } }

        // Then
        val saleLines = output.lines().filter { it.contains("sale $saleId") }
        assertThat(saleLines).hasSize(1)
        assertThat(saleLines.single()).contains("INFO", "Order paid by CASH for event $eventId: sale $saleId")
    }

    @Test
    fun `should log why a volunteer session was refused, without the token`(output: CapturedOutput) {
        // Given
        val eventId = givenAnOpenStand(logInAsOrganizer(), volunteerAccessCode = "730629")
        val token =
            enterTheCashRegister(eventId, "730629")
                .andExpect { status { isOk() } }
                .body()
                .get("token")
                .asString()

        // When
        clock.advanceBy(Duration.ofHours(12).plusSeconds(1))
        mockMvc.get("/api/cash-registers/$eventId") { with(bearer(token)) }.andExpect { status { isUnauthorized() } }

        // Then
        assertThat(output).contains("Volunteer session refused on GET /api/cash-registers/$eventId", "expired")
        assertThat(output).doesNotContain(token)
    }
}
