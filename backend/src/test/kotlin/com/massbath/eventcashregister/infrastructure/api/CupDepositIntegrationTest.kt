package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class CupDepositIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private fun cupDeposit(cents: Long) = """{"cupDepositCents": $cents}"""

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

    /** Returns the link to an event whose stand lends cups, at the cup deposit it starts at: 1,00 €. */
    private fun givenAnEventThatLendsCups(organizer: String): Link =
        givenAnEventInPreparation(organizer).also { event ->
            follow(follow(event, organizer).body().link("startLendingCups"), organizer).andExpect { status { isNoContent() } }
        }

    private fun setTheCupDepositLinkOf(
        event: Link,
        organizer: String,
    ): Link = follow(event, organizer).body().link("setTheCupDeposit")

    private fun setTheCupDeposit(
        event: Link,
        body: String,
        organizer: String,
    ): ResultActionsDsl = follow(setTheCupDepositLinkOf(event, organizer), organizer, body)

    // An unknown event gives no link to follow: these refusals are reached by building the URL.
    private fun putACupDepositOnAnUnknownEvent(organizer: String? = null): ResultActionsDsl =
        mockMvc.put("/api/events/$UNKNOWN_ID/cup-deposit") {
            organizer?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = cupDeposit(100)
        }

    private fun ResultActionsDsl.andExpectCupDepositOf(
        cents: Long,
        lendsCups: Boolean,
    ): ResultActionsDsl =
        andExpect {
            status { isOk() }
            jsonPath("$.cupDepositCents") { value(cents) }
            jsonPath("$.lendsCups") { value(lendsCups) }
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
    fun `should set the cup deposit by following its link and show it once read again`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventThatLendsCups(organizer)
        val setTheCupDeposit = setTheCupDepositLinkOf(event, organizer)

        // When / Then
        assertThat(setTheCupDeposit).isEqualTo(Link("${event.href}/cup-deposit", "PUT"))
        follow(setTheCupDeposit, organizer, cupDeposit(200)).andExpect {
            status { isNoContent() }
            content { string("") }
        }
        follow(event, organizer).andExpectCupDepositOf(200, lendsCups = true)
    }

    @ParameterizedTest
    @ValueSource(longs = [0, -100])
    fun `should refuse a cup deposit of 0 or less with its error code and keep the previous one`(cents: Long) {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventThatLendsCups(organizer)

        // When / Then
        setTheCupDeposit(event, cupDeposit(cents), organizer)
            .andExpectProblem(400, "Invalid cup deposit", "The cup deposit must be above 0.", "INVALID_CUP_DEPOSIT")
        follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true)
    }

    @Test
    fun `should refuse a cup deposit that is not an amount and keep the previous one`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventThatLendsCups(organizer)

        // When
        setTheCupDeposit(event, """{"cupDepositCents": "one euro"}""", organizer).andExpect {
            status { isBadRequest() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.errors") { doesNotExist() }
        }

        // Then
        follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true)
    }

    @Test
    fun `should refuse to set the cup deposit of a stand that stopped lending cups meanwhile with its error code`() {
        // Given the organizer read the event page, then stopped lending cups from another tab
        val organizer = logInAsOrganizer()
        val event = givenAnEventThatLendsCups(organizer)
        val eventPage = follow(event, organizer).body()
        follow(eventPage.link("stopLendingCups"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(eventPage.link("setTheCupDeposit"), organizer, cupDeposit(200))
            .andExpectProblem(409, "Event lends no cups", "The event lends no cups.", "EVENT_LENDS_NO_CUPS")
        follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
    }

    @Test
    fun `should refuse to set the cup deposit when another organizer changed the event meanwhile`() {
        // Given the organizer has read the event page, then another organizer adds a crêpe
        val organizer = logInAsOrganizer()
        val event = givenAnEventThatLendsCups(organizer)
        val setTheCupDeposit = setTheCupDepositLinkOf(event, organizer)
        anotherOrganizer.changeTheEventAfterTheNextRead { read ->
            (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
        }

        // When / Then
        follow(setTheCupDeposit, organizer, cupDeposit(200)).andExpectProblem(
            409,
            "Event changed meanwhile",
            "Another change of the event was saved after it was read: read it again, then retry.",
            "EVENT_CHANGED_MEANWHILE",
        )
        follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true)
    }

    @Test
    fun `should refuse to set the cup deposit once the stand is open with its error code, and no longer give its link`() {
        // Given the organizer read the event page, then opened the stand from another tab
        val organizer = logInAsOrganizer()
        val event = givenAnEventThatLendsCups(organizer)
        val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
        follow(follow(event, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
        val eventPage = follow(event, organizer).body()
        follow(eventPage.link("openTheStand"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(eventPage.link("setTheCupDeposit"), organizer, cupDeposit(200)).andExpectProblem(
            409,
            "Event not in preparation",
            "The event is no longer in preparation.",
            "EVENT_NOT_IN_PREPARATION",
        )
        follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true).andExpect {
            jsonPath("$.status") { value("OPEN") }
            jsonPath("$._links.setTheCupDeposit") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse to set the cup deposit of an unknown event with its error code`() {
        putACupDepositOnAnUnknownEvent(logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse to set the cup deposit without an organizer session`() {
        putACupDepositOnAnUnknownEvent().andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse to set the cup deposit of an event of another association as an unknown event`() {
        // Given the link of an event of another association
        val theirOrganizer = logInAsAnotherAssociation()
        val theirEvent = givenAnEventThatLendsCups(theirOrganizer)
        val setTheCupDeposit = setTheCupDepositLinkOf(theirEvent, theirOrganizer)
        val id = theirEvent.href.substringAfterLast('/')

        // When / Then
        follow(setTheCupDeposit, logInAsOrganizer(), cupDeposit(200))
            .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
        follow(theirEvent, theirOrganizer).andExpectCupDepositOf(100, lendsCups = true)
    }
}
