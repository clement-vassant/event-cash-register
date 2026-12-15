package com.massbath.eventcashregister.infrastructure.api

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.post
import java.time.Duration
import java.time.Instant

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class StandClosingIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-13", "cashFloatCents": 5000, "volunteerAccessCode": "4821"}"""

    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""

    /** Returns the link to the prepared event, as the front receives it. */
    private fun givenAnEventInPreparation(organizer: String): Link {
        val event =
            mockMvc
                .post("/api/events") {
                    with(bearer(organizer))
                    contentType = MediaType.APPLICATION_JSON
                    content = villageFair
                }.andExpect { status { isCreated() } }
                .body()
                .link("self")
        follow(follow(event, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
        return event
    }

    /** Returns the link to the event whose stand is open. */
    private fun givenAnOpenEvent(organizer: String): Link {
        val event = givenAnEventInPreparation(organizer)
        follow(follow(event, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }
        return event
    }

    private fun closeTheStandLinkOf(
        event: Link,
        organizer: String,
    ): Link = follow(event, organizer).body().link("closeTheStand")

    // An event in preparation or unknown gives no link to follow: these refusals are reached by building the URL.
    private fun closeTheStandOf(
        eventId: String,
        organizer: String? = null,
    ): ResultActionsDsl = mockMvc.post("/api/events/$eventId/closing") { organizer?.let { with(bearer(it)) } }

    private fun ResultActionsDsl.andExpectEventStatus(expected: String): ResultActionsDsl =
        andExpect {
            status { isOk() }
            jsonPath("$.status") { value(expected) }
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

    @Test
    fun `should close the stand by following its link`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnOpenEvent(organizer)
        val closeTheStand = closeTheStandLinkOf(event, organizer)

        // When / Then
        assertThat(closeTheStand).isEqualTo(Link("${event.href}/closing", "POST"))
        follow(closeTheStand, organizer).andExpect {
            status { isNoContent() }
            content { string("") }
        }
    }

    @Test
    fun `should show the closed event with the time its stand was closed at, no volunteer cash register and only its report link`() {
        // Given the stand is closed on 13/06/2027 at 23:10 in Paris
        val organizer = logInAsOrganizer()
        val event = givenAnOpenEvent(organizer)
        val id = event.href.substringAfterLast('/')
        val lemonadeId =
            follow(event, organizer)
                .body()
                .get("menu")
                .first()
                .get("id")
                .asString()
        clock.setTo(Instant.parse("2027-06-13T21:10:00Z"))

        // When
        follow(closeTheStandLinkOf(event, organizer), organizer).andExpect { status { isNoContent() } }

        // Then
        follow(event, organizer).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "id": "$id",
                      "name": "Village fair",
                      "date": "2027-06-13",
                      "cashFloatCents": 5000,
                      "volunteerAccessCode": "4821",
                      "status": "CLOSED",
                      "closedAt": "2027-06-13T21:10:00Z",
                      "cupDepositCents": 0,
                      "lendsCups": false,
                      "paymentTerminal": "AVAILABLE",
                      "menu": [
                        { "id": "$lemonadeId", "name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200, "_links": {} }
                      ],
                      "standSetupsToCopy": [],
                      "_links": {
                        "self": { "href": "/api/events/$id", "method": "GET" },
                        "showTheEventReport": { "href": "/api/events/$id/report", "method": "GET" },
                        "listTheSales": { "href": "/api/events/$id/sales", "method": "GET" }
                      }
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    fun `should refuse to close the stand twice with its error code, and keep the time it was first closed at`() {
        // Given the organizer closed the stand from one tab, then confirms again from another
        val organizer = logInAsOrganizer()
        val event = givenAnOpenEvent(organizer)
        val closeTheStand = closeTheStandLinkOf(event, organizer)
        clock.setTo(Instant.parse("2027-06-13T21:10:00Z"))
        follow(closeTheStand, organizer).andExpect { status { isNoContent() } }
        clock.advanceBy(Duration.ofMinutes(2))

        // When / Then
        follow(closeTheStand, organizer).andExpectProblem(409, "Stand closed", "The stand of the event is closed.", "STAND_CLOSED")
        follow(event, organizer).andExpectEventStatus("CLOSED").andExpect {
            jsonPath("$.closedAt") { value("2027-06-13T21:10:00Z") }
        }
    }

    @Test
    fun `should not offer to close the stand of an event in preparation, and refuse it with its error code`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        val id = event.href.substringAfterLast('/')

        // When / Then
        follow(event, organizer).andExpect {
            jsonPath("$._links.closeTheStand") { doesNotExist() }
            jsonPath("$._links.showTheEventReport") { doesNotExist() }
            jsonPath("$._links.listTheSales") { doesNotExist() }
            jsonPath("$.closedAt") { doesNotExist() }
        }
        closeTheStandOf(id, organizer).andExpectProblem(409, "Event not open", "The stand of the event is not open.", "EVENT_NOT_OPEN")
        follow(event, organizer).andExpectEventStatus("IN_PREPARATION")
    }

    @Test
    fun `should refuse to close the stand of an unknown event with its error code`() {
        closeTheStandOf(UNKNOWN_ID, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse to close the stand without an organizer session`() {
        closeTheStandOf(UNKNOWN_ID).andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse to close the stand of an event of another association as an unknown event`() {
        // Given the link to close the stand of an event of another association
        val theirOrganizer = logInAsAnotherAssociation()
        val theirEvent = givenAnOpenEvent(theirOrganizer)
        val closeTheStand = closeTheStandLinkOf(theirEvent, theirOrganizer)
        val id = theirEvent.href.substringAfterLast('/')

        // When / Then
        follow(closeTheStand, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
        follow(theirEvent, theirOrganizer).andExpectEventStatus("OPEN")
    }
}
