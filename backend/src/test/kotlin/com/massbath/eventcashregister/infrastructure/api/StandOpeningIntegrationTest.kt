package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.post

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class StandOpeningIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""

    /** Returns the link to the prepared event, as the front receives it. */
    private fun givenAnEventInPreparation(organizer: String): Link =
        mockMvc
            .post("/api/events") {
                with(bearer(organizer))
                contentType = MediaType.APPLICATION_JSON
                content = villageFair
            }.andExpect { status { isCreated() } }
            .body()
            .link("self")

    /** Adds a lemonade to the menu of the event and returns its id. */
    private fun givenALemonadeOnTheMenu(
        event: Link,
        organizer: String,
    ): String =
        follow(follow(event, organizer).body().link("addAMenuItem"), organizer, lemonade)
            .andExpect { status { isCreated() } }
            .body()
            .get("id")
            .asString()

    private fun openTheStandLinkOf(
        event: Link,
        organizer: String,
    ): Link = follow(event, organizer).body().link("openTheStand")

    // An unknown event gives no link to follow: these refusals are reached by building the URL.
    private fun openTheStandOfAnUnknownEvent(organizer: String? = null): ResultActionsDsl =
        mockMvc.post("/api/events/$UNKNOWN_ID/opening") { organizer?.let { with(bearer(it)) } }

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
    fun `should open the stand by following its link`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        givenALemonadeOnTheMenu(event, organizer)
        val openTheStand = openTheStandLinkOf(event, organizer)

        // When / Then
        assertThat(openTheStand).isEqualTo(Link("${event.href}/opening", "POST"))
        follow(openTheStand, organizer).andExpect {
            status { isNoContent() }
            content { string("") }
        }
    }

    @Test
    fun `should show the open event with its frozen menu, its volunteer cash register path and the links to close it and to report`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        val id = event.href.substringAfterLast('/')
        val lemonadeId = givenALemonadeOnTheMenu(event, organizer)

        // When
        follow(openTheStandLinkOf(event, organizer), organizer).andExpect { status { isNoContent() } }

        // Then
        follow(event, organizer).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "id": "$id",
                      "name": "Village fair",
                      "date": "2027-06-14",
                      "cashFloatCents": 15000,
                      "volunteerAccessCode": "4821",
                      "status": "OPEN",
                      "cupDepositCents": 0,
                      "lendsCups": false,
                      "paymentTerminal": "AVAILABLE",
                      "menu": [
                        { "id": "$lemonadeId", "name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200, "_links": {} }
                      ],
                      "cashRegisterPath": "/caisse/$id",
                      "standSetupsToCopy": [],
                      "_links": {
                        "self": { "href": "/api/events/$id", "method": "GET" },
                        "closeTheStand": { "href": "/api/events/$id/closing", "method": "POST" },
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
    fun `should refuse to open the stand twice with its error code`() {
        // Given the organizer opened the stand from one tab, then confirms again from another
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        givenALemonadeOnTheMenu(event, organizer)
        val openTheStand = openTheStandLinkOf(event, organizer)
        follow(openTheStand, organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(openTheStand, organizer).andExpectProblem(
            409,
            "Event not in preparation",
            "The event is no longer in preparation.",
            "EVENT_NOT_IN_PREPARATION",
        )
        follow(event, organizer).andExpectEventStatus("OPEN")
    }

    @Test
    fun `should refuse to open the stand once its menu was emptied with its error code`() {
        // Given the organizer read the event page, then removed its only item from another tab
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        val lemonadeId = givenALemonadeOnTheMenu(event, organizer)
        val eventPage = follow(event, organizer).body()
        follow(eventPage.menuItem(lemonadeId).link("removeAMenuItem"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(eventPage.link("openTheStand"), organizer)
            .andExpectProblem(409, "Empty menu", "The stand cannot open with an empty menu.", "EMPTY_MENU")
        follow(event, organizer).andExpectEventStatus("IN_PREPARATION")
    }

    @Test
    fun `should refuse to open the stand when another organizer changed the event meanwhile`() {
        // Given the organizer has read the event page, then another organizer adds a crêpe
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        givenALemonadeOnTheMenu(event, organizer)
        val openTheStand = openTheStandLinkOf(event, organizer)
        anotherOrganizer.changeTheEventAfterTheNextRead { read ->
            (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
        }

        // When / Then
        follow(openTheStand, organizer).andExpectProblem(
            409,
            "Event changed meanwhile",
            "Another change of the event was saved after it was read: read it again, then retry.",
            "EVENT_CHANGED_MEANWHILE",
        )
        follow(event, organizer).andExpectEventStatus("IN_PREPARATION")
    }

    @Test
    fun `should refuse to open the stand of an unknown event with its error code`() {
        openTheStandOfAnUnknownEvent(logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse to open the stand without an organizer session`() {
        openTheStandOfAnUnknownEvent().andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse to open the stand of an event of another association as an unknown event`() {
        // Given the link to open the stand of an event of another association
        val theirOrganizer = logInAsAnotherAssociation()
        val theirEvent = givenAnEventInPreparation(theirOrganizer)
        givenALemonadeOnTheMenu(theirEvent, theirOrganizer)
        val openTheStand = openTheStandLinkOf(theirEvent, theirOrganizer)
        val id = theirEvent.href.substringAfterLast('/')

        // When / Then
        follow(openTheStand, logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
        follow(theirEvent, theirOrganizer).andExpectEventStatus("IN_PREPARATION")
    }
}
