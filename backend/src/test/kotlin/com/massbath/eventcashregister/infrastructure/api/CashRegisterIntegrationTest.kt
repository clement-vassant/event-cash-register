package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.infrastructure.persistence.ORGANIZER_TOKEN_SECRET
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import tools.jackson.databind.json.JsonMapper
import java.time.Duration
import java.util.Base64
import java.util.UUID

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class CashRegisterIntegrationTest : IntegrationTest() {
    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
    private val crepe = """{"name": "Crêpe", "category": "FOOD", "priceCents": 250}"""

    private val leasPhone = UUID.fromString("3f9a1c2e-7b4d-4e8f-a6c1-0d2b5e7f9a13")
    private val tomsPhone = UUID.fromString("b81e4d07-2c6a-4f39-9e5d-7a0c3b6f1e28")

    private data class Stand(
        val id: String,
        val menuItemIds: List<String>,
        // The organizer page of the event, as the organizer reaches it.
        val organizerPage: Link,
    )

    /** Prepares an event as the organizer, adds [items] to its menu and, if [open], opens its stand. */
    private fun givenAStand(
        name: String = "Village fair",
        volunteerAccessCode: String = "4821",
        cashFloatCents: Long = 15_000,
        items: List<String> = listOf(lemonade, crepe),
        open: Boolean = true,
    ): Stand {
        val organizer = logInAsOrganizer()
        val event =
            mockMvc
                .post("/api/events") {
                    with(bearer(organizer))
                    contentType = MediaType.APPLICATION_JSON
                    content =
                        """
                        {"name": "$name", "date": "2027-06-14",
                         "cashFloatCents": $cashFloatCents, "volunteerAccessCode": "$volunteerAccessCode"}
                        """
                }.andExpect { status { isCreated() } }
                .body()
                .link("self")
        items.forEach { item ->
            follow(follow(event, organizer).body().link("addAMenuItem"), organizer, item).andExpect { status { isCreated() } }
        }
        if (open) follow(follow(event, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }
        val page = follow(event, organizer).body()
        return Stand(page.get("id").asString(), page.get("menu").toList().map { it.get("id").asString() }, event)
    }

    // The cash register is an entry point: the front builds its URLs from the event id of the QR code.
    private fun enter(
        eventId: String,
        accessCode: String,
        phone: UUID = leasPhone,
    ): ResultActionsDsl =
        mockMvc.post("/api/cash-registers/$eventId/session") {
            contentType = MediaType.APPLICATION_JSON
            content = """{"accessCode": "$accessCode", "deviceId": "$phone"}"""
        }

    /** Returns the volunteer session token. */
    private fun givenAVolunteerIn(
        eventId: String,
        accessCode: String = "4821",
        phone: UUID = leasPhone,
    ): String =
        enter(eventId, accessCode, phone)
            .andExpect { status { isOk() } }
            .body()
            .get("token")
            .asString()

    private fun showTheCashRegister(
        eventId: String,
        token: String? = null,
    ): ResultActionsDsl = mockMvc.get("/api/cash-registers/$eventId") { token?.let { with(bearer(it)) } }

    /** A volunteer session token signed as the server signs them, for whatever secret or lifetime the test needs. */
    private fun volunteerTokenFor(
        eventId: String,
        secret: String = ORGANIZER_TOKEN_SECRET,
        lifetime: Duration? = Duration.ofHours(12),
    ): String = sessionTokenFor(subject = eventId, secret = secret, scope = "VOLUNTEER", lifetime = lifetime)

    private fun ResultActionsDsl.isTheCashRegisterOf(name: String): ResultActionsDsl =
        andExpect {
            status { isOk() }
            jsonPath("$.eventName") { value(name) }
        }

    // The front reads any 401 of the cash register as an access to enter again with the code.
    private fun ResultActionsDsl.isRefusedForWantOfAVolunteerSession(): ResultActionsDsl =
        andExpect {
            status { isUnauthorized() }
            header { string(HttpHeaders.WWW_AUTHENTICATE, "Bearer") }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Volunteer session required") }
            jsonPath("$.eventName") { doesNotExist() }
            jsonPath("$.menu") { doesNotExist() }
        }

    private fun ResultActionsDsl.andExpectProblem(
        statusCode: Int,
        title: String,
        detail: String,
        code: String,
    ): ResultActionsDsl {
        val instance = andReturn().request.requestURI
        return andExpect {
            status { isEqualTo(statusCode) }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            content {
                json(
                    """
                    {"title": "$title", "status": $statusCode, "detail": "$detail", "instance": "$instance", "errors": ["$code"]}
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    // POST /api/cash-registers/{eventId}/session

    @Test
    fun `should give a volunteer who types the right code a session token expiring in 12 hours`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enter(stand.id, "4821").andExpect {
            status { isOk() }
            content { contentType(MediaType.APPLICATION_JSON) }
            jsonPath("$.token") { isNotEmpty() }
            jsonPath("$.expiresAt") { value("2027-06-14T20:00:00Z") }
            jsonPath("$.length()") { value(2) }
        }
    }

    @Test
    fun `should give a volunteer session token for the cash register of that event only`() {
        // Given
        val stand = givenAStand()
        val (_, payload, _) = givenAVolunteerIn(stand.id).split(".")

        // When
        val claims = JsonMapper().readTree(Base64.getUrlDecoder().decode(payload))

        // Then
        assertThat(claims.get("sub").asString()).isEqualTo(stand.id)
        assertThat(claims.get("scope").asString()).isEqualTo("VOLUNTEER")
    }

    @Test
    fun `should let a volunteer in with a code that starts with a zero`() {
        val stand = givenAStand(volunteerAccessCode = "0482")

        enter(stand.id, "0482").andExpect { status { isOk() } }
    }

    @Test
    fun `should refuse a wrong code with its error code`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enter(stand.id, "1234").andExpectProblem(
            400,
            "Wrong volunteer access code",
            "The volunteer access code does not match.",
            "WRONG_VOLUNTEER_ACCESS_CODE",
        )
    }

    @Test
    fun `should refuse a malformed code as a wrong code`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        enter(stand.id, "482").andExpectProblem(
            400,
            "Wrong volunteer access code",
            "The volunteer access code does not match.",
            "WRONG_VOLUNTEER_ACCESS_CODE",
        )
    }

    @Test
    fun `should refuse the code of another open stand as a wrong code`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        givenAStand(name = "Summer festival", volunteerAccessCode = "7310")

        // When / Then
        enter(villageFair.id, "7310").andExpectProblem(
            400,
            "Wrong volunteer access code",
            "The volunteer access code does not match.",
            "WRONG_VOLUNTEER_ACCESS_CODE",
        )
    }

    @Test
    fun `should refuse to let a volunteer in while the event is in preparation, with its error code`() {
        val stand = givenAStand(volunteerAccessCode = "4821", open = false)

        enter(stand.id, "4821").andExpectProblem(
            409,
            "Event not open",
            "The stand of the event is not open.",
            "EVENT_NOT_OPEN",
        )
    }

    @Test
    fun `should refuse to let a volunteer into the cash register of an unknown event, with its error code`() {
        enter(UNKNOWN_ID, "4821").andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse the right code on a phone after 5 wrong codes within the minute, with its error code`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When / Then
        enter(stand.id, "4821", leasPhone).andExpectProblem(
            429,
            "Too many wrong access codes",
            "Too many wrong access codes were typed: try again in a minute.",
            "TOO_MANY_WRONG_ACCESS_CODES",
        )
    }

    @Test
    fun `should let another phone in while a phone is refused for too many wrong codes`() {
        // Given
        val stand = givenAStand(volunteerAccessCode = "4821")
        repeat(5) { enter(stand.id, "1234", leasPhone).andExpect { status { isBadRequest() } } }

        // When / Then
        enter(stand.id, "4821", tomsPhone).andExpect { status { isOk() } }
    }

    @Test
    fun `should refuse a request to enter without the phone it comes from`() {
        val stand = givenAStand(volunteerAccessCode = "4821")

        mockMvc
            .post("/api/cash-registers/${stand.id}/session") {
                contentType = MediaType.APPLICATION_JSON
                content = """{"accessCode": "4821"}"""
            }.andExpect { status { isBadRequest() } }
    }

    // GET /api/cash-registers/{eventId}

    @Test
    fun `should show the cash register with the name of the event and its menu in order, and nothing of the organizer`() {
        // Given
        val stand =
            givenAStand(name = "Village fair", volunteerAccessCode = "4821", cashFloatCents = 15_000, items = listOf(lemonade, crepe))
        val (lemonadeId, crepeId) = stand.menuItemIds
        val token = givenAVolunteerIn(stand.id, "4821")

        // When / Then
        showTheCashRegister(stand.id, token).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "eventName": "Village fair",
                      "menu": [
                        { "id": "$lemonadeId", "name": "Lemonade 25 cl", "priceCents": 200 },
                        { "id": "$crepeId", "name": "Crêpe", "priceCents": 250 }
                      ]
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `should let a volunteer come back to the cash register an hour later without typing the code`() {
        // Given
        val stand = givenAStand(name = "Village fair")
        val token = givenAVolunteerIn(stand.id)

        // When
        clock.advanceBy(Duration.ofHours(1))

        // Then
        showTheCashRegister(stand.id, token).isTheCashRegisterOf("Village fair")
    }

    @Test
    fun `should still show the cash register just before the volunteer session expires`() {
        val stand = givenAStand(name = "Village fair")
        val token = givenAVolunteerIn(stand.id)

        clock.advanceBy(Duration.ofHours(12).minusSeconds(1))

        showTheCashRegister(stand.id, token).isTheCashRegisterOf("Village fair")
    }

    @Test
    fun `should let two phones be in the same cash register at once`() {
        // Given
        val stand = givenAStand(name = "Village fair")
        val leasToken = givenAVolunteerIn(stand.id, phone = leasPhone)

        // When
        val tomsToken = givenAVolunteerIn(stand.id, phone = tomsPhone)

        // Then
        showTheCashRegister(stand.id, leasToken).isTheCashRegisterOf("Village fair")
        showTheCashRegister(stand.id, tomsToken).isTheCashRegisterOf("Village fair")
    }

    @Test
    fun `should keep showing the cash register to a volunteer already in after 30 wrong codes within the minute`() {
        // Given a volunteer in, then 30 wrong codes typed from 6 phones
        val stand = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val token = givenAVolunteerIn(stand.id)
        repeat(6) {
            val phone = UUID.randomUUID()
            repeat(5) { enter(stand.id, "1234", phone).andExpect { status { isBadRequest() } } }
        }

        // When / Then
        showTheCashRegister(stand.id, token).isTheCashRegisterOf("Village fair")
        enter(stand.id, "4821", tomsPhone).andExpect { status { isTooManyRequests() } }
    }

    @Test
    fun `should refuse to show the cash register of an unknown event with its error code`() {
        showTheCashRegister(UNKNOWN_ID, volunteerTokenFor(UNKNOWN_ID))
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    // Scenario Outline: A session that does not open the cash register

    @Test
    fun `should refuse to show the cash register without a volunteer session`() {
        val stand = givenAStand()

        showTheCashRegister(stand.id).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to an expired volunteer session`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)

        // When
        clock.advanceBy(Duration.ofHours(12).plusSeconds(1))

        // Then
        showTheCashRegister(stand.id, token).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to a tampered volunteer session`() {
        // Given a volunteer session of the summer festival, whose subject is changed to the village fair
        val villageFair = givenAStand(name = "Village fair")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val (header, payload, signature) = givenAVolunteerIn(summerFestival.id, "7310").split(".")
        val retargeted = String(Base64.getUrlDecoder().decode(payload)).replace(summerFestival.id, villageFair.id)
        val tampered = "$header.${Base64.getUrlEncoder().withoutPadding().encodeToString(retargeted.toByteArray())}.$signature"

        // When / Then
        showTheCashRegister(villageFair.id, tampered).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to a volunteer session signed by someone else`() {
        val stand = givenAStand()
        val forged = volunteerTokenFor(stand.id, secret = "another-secret-at-least-32-bytes-long!!")

        showTheCashRegister(stand.id, forged).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to a volunteer session without expiry`() {
        val stand = givenAStand()
        val everlasting = volunteerTokenFor(stand.id, lifetime = null)

        showTheCashRegister(stand.id, everlasting).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register of a stand to the volunteer session of another stand`() {
        // Given
        val villageFair = givenAStand(name = "Village fair", volunteerAccessCode = "4821")
        val summerFestival = givenAStand(name = "Summer festival", volunteerAccessCode = "7310")
        val villageFairToken = givenAVolunteerIn(villageFair.id, "4821")

        // When / Then
        showTheCashRegister(summerFestival.id, villageFairToken).isRefusedForWantOfAVolunteerSession()
    }

    @Test
    fun `should refuse to show the cash register to an organizer session`() {
        val stand = givenAStand()

        showTheCashRegister(stand.id, logInAsOrganizer()).isRefusedForWantOfAVolunteerSession()
    }

    // Rule: A volunteer session opens no organizer screen

    @Test
    fun `should refuse a volunteer session on the organizer page of its event`() {
        // Given
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)

        // When / Then
        follow(stand.organizerPage, token).andExpect {
            status { isForbidden() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.title") { value("Organizer access required") }
            jsonPath("$.volunteerAccessCode") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse a volunteer session on the list of the organizer's events`() {
        val stand = givenAStand()
        val token = givenAVolunteerIn(stand.id)

        mockMvc.get("/api/events") { with(bearer(token)) }.andExpect { status { isForbidden() } }
    }
}
