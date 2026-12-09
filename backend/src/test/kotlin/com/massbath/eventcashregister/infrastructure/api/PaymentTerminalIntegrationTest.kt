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
import org.springframework.test.web.servlet.put

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class PaymentTerminalIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private val aPaymentTerminal = """{"paymentTerminal": "AVAILABLE"}"""
    private val noPaymentTerminal = """{"paymentTerminal": "NONE"}"""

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

    private fun setThePaymentTerminalLinkOf(
        event: Link,
        organizer: String,
    ): Link = follow(event, organizer).body().link("setThePaymentTerminal")

    private fun setThePaymentTerminal(
        event: Link,
        body: String,
        organizer: String,
    ): ResultActionsDsl = follow(setThePaymentTerminalLinkOf(event, organizer), organizer, body)

    // An unknown event gives no link to follow: these refusals are reached by building the URL.
    private fun putNoPaymentTerminalOnAnUnknownEvent(organizer: String? = null): ResultActionsDsl =
        mockMvc.put("/api/events/$UNKNOWN_ID/payment-terminal") {
            organizer?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = noPaymentTerminal
        }

    private fun ResultActionsDsl.andExpectPaymentTerminal(expected: String): ResultActionsDsl =
        andExpect {
            status { isOk() }
            jsonPath("$.paymentTerminal") { value(expected) }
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
    fun `should show a newly prepared event with a payment terminal and the link to set it`() {
        // Given
        val organizer = logInAsOrganizer()

        // When
        val event = givenAnEventInPreparation(organizer)

        // Then
        follow(event, organizer).andExpectPaymentTerminal("AVAILABLE")
        assertThat(setThePaymentTerminalLinkOf(event, organizer)).isEqualTo(Link("${event.href}/payment-terminal", "PUT"))
    }

    @Test
    fun `should set that the stand has no payment terminal by following its link and show it once read again`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)

        // When
        setThePaymentTerminal(event, noPaymentTerminal, organizer).andExpect {
            status { isNoContent() }
            content { string("") }
        }

        // Then
        follow(event, organizer).andExpectPaymentTerminal("NONE")
    }

    @Test
    fun `should set that the stand has a payment terminal again`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        setThePaymentTerminal(event, noPaymentTerminal, organizer).andExpect { status { isNoContent() } }

        // When
        setThePaymentTerminal(event, aPaymentTerminal, organizer).andExpect { status { isNoContent() } }

        // Then
        follow(event, organizer).andExpectPaymentTerminal("AVAILABLE")
    }

    @Test
    fun `should refuse an unknown payment terminal and keep the previous one`() {
        // Given
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)

        // When
        setThePaymentTerminal(event, """{"paymentTerminal": "MAYBE"}""", organizer).andExpect {
            status { isBadRequest() }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            jsonPath("$.errors") { doesNotExist() }
        }

        // Then
        follow(event, organizer).andExpectPaymentTerminal("AVAILABLE")
    }

    @Test
    fun `should refuse to set the payment terminal once the stand is open with its error code, and no longer give its link`() {
        // Given the organizer read the event page, then opened the stand from another tab
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
        follow(follow(event, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
        val eventPage = follow(event, organizer).body()
        follow(eventPage.link("openTheStand"), organizer).andExpect { status { isNoContent() } }

        // When / Then
        follow(eventPage.link("setThePaymentTerminal"), organizer, noPaymentTerminal).andExpectProblem(
            409,
            "Event not in preparation",
            "The event is no longer in preparation.",
            "EVENT_NOT_IN_PREPARATION",
        )
        follow(event, organizer).andExpect {
            jsonPath("$.status") { value("OPEN") }
            jsonPath("$.paymentTerminal") { value("AVAILABLE") }
            jsonPath("$._links.setThePaymentTerminal") { doesNotExist() }
        }
    }

    @Test
    fun `should refuse to set the payment terminal when another organizer changed the event meanwhile`() {
        // Given the organizer has read the event page, then another organizer adds a crêpe
        val organizer = logInAsOrganizer()
        val event = givenAnEventInPreparation(organizer)
        val setThePaymentTerminal = setThePaymentTerminalLinkOf(event, organizer)
        anotherOrganizer.changeTheEventAfterTheNextRead { read ->
            (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
        }

        // When / Then
        follow(setThePaymentTerminal, organizer, noPaymentTerminal).andExpectProblem(
            409,
            "Event changed meanwhile",
            "Another change of the event was saved after it was read: read it again, then retry.",
            "EVENT_CHANGED_MEANWHILE",
        )
        follow(event, organizer).andExpectPaymentTerminal("AVAILABLE")
    }

    @Test
    fun `should refuse to set the payment terminal of an unknown event with its error code`() {
        putNoPaymentTerminalOnAnUnknownEvent(logInAsOrganizer())
            .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
    }

    @Test
    fun `should refuse to set the payment terminal without an organizer session`() {
        putNoPaymentTerminalOnAnUnknownEvent().andExpect { status { isUnauthorized() } }
    }

    @Test
    fun `should refuse to set the payment terminal of an event of another association as an unknown event`() {
        // Given the link of an event of another association
        val theirOrganizer = logInAsAnotherAssociation()
        val theirEvent = givenAnEventInPreparation(theirOrganizer)
        val setThePaymentTerminal = setThePaymentTerminalLinkOf(theirEvent, theirOrganizer)
        val id = theirEvent.href.substringAfterLast('/')

        // When / Then
        follow(setThePaymentTerminal, logInAsOrganizer(), noPaymentTerminal)
            .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
        follow(theirEvent, theirOrganizer).andExpectPaymentTerminal("AVAILABLE")
    }
}
