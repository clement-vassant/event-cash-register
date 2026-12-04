package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import org.junit.jupiter.api.Test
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
    fun `should set the cup deposit and show that the stand lends cups`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)

        // When
        setTheCupDeposit(event, cupDeposit(100), organizer).andExpect { status { isNoContent() } }

        // Then
        follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true)
    }

    @Test
    fun `should replace the cup deposit with the new amount`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        setTheCupDeposit(event, cupDeposit(100), organizer).andExpect { status { isNoContent() } }

        // When
        setTheCupDeposit(event, cupDeposit(200), organizer).andExpect { status { isNoContent() } }

        // Then
        follow(event, organizer).andExpectCupDepositOf(200, lendsCups = true)
    }

    @Test
    fun `should stop lending cups once the cup deposit is set to 0`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        setTheCupDeposit(event, cupDeposit(100), organizer).andExpect { status { isNoContent() } }

        // When
        setTheCupDeposit(event, cupDeposit(0), organizer).andExpect { status { isNoContent() } }

        // Then
        follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
    }

    @Test
    fun `should refuse a negative cup deposit with its error code and keep the previous one`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)

        // When / Then
        setTheCupDeposit(event, cupDeposit(-100), organizer)
            .andExpectProblem(400, "Negative cup deposit", "The cup deposit cannot be negative.", "NEGATIVE_CUP_DEPOSIT")
        follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
    }

    @Test
    fun `should refuse a cup deposit that is not an amount`() {
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)

        setTheCupDeposit(event, """{"cupDepositCents": "one euro"}""", organizer).andExpect {
            status { isBadRequest() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.errors") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse to set the cup deposit when another organizer changed the event meanwhile`() {
        // Given the organizer has read the event page, then another organizer adds a crêpe
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        val setTheCupDeposit = setTheCupDepositLinkOf(event, organizer)
        anotherOrganizer.changeTheEventAfterTheNextRead { read ->
            (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
        }

        // When / Then
        follow(setTheCupDeposit, organizer, cupDeposit(100)).andExpectProblem(
            409,
            "Event changed meanwhile",
            "Another change of the event was saved after it was read: read it again, then retry.",
            "EVENT_CHANGED_MEANWHILE",
        )
        follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
    }

    @Test
    fun `should refuse to set the cup deposit once the stand is open with its error code`() {
        // Given the organizer read the event page, then opened the stand from another tab
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        setTheCupDeposit(event, cupDeposit(100), organizer).andExpect { status { isNoContent() } }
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
        follow(event, organizer).andExpect { jsonPath("$.cupDepositCents") { value(100) } }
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
        val theirEvent = givenAnEventInPreparation(theirOrganizer)
        val setTheCupDeposit = setTheCupDepositLinkOf(theirEvent, theirOrganizer)
        val id = theirEvent.href.substringAfterLast('/')

        // When / Then
        follow(setTheCupDeposit, logInAsOrganizer(), cupDeposit(100))
            .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
        follow(theirEvent, theirOrganizer).andExpectCupDepositOf(0, lendsCups = false)
    }
}
