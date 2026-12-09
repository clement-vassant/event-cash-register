package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import tools.jackson.databind.JsonNode

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class CupLendingIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""

    private fun cupDeposit(cents: Long) = """{"cupDepositCents": $cents}"""

    /** Returns the link to the prepared event, as the front receives it: its stand lends no cups. */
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
            follow(pageOf(event, organizer).link("startLendingCups"), organizer).andExpect { status { isNoContent() } }
        }

    /** Returns the link to an event whose stand lends cups at [cents]. */
    private fun givenAnEventWithACupDepositOf(
        cents: Long,
        organizer: String,
    ): Link =
        givenAnEventThatLendsCups(organizer).also { event ->
            follow(pageOf(event, organizer).link("setTheCupDeposit"), organizer, cupDeposit(cents)).andExpect { status { isNoContent() } }
        }

    private fun pageOf(
        event: Link,
        organizer: String,
    ): JsonNode = follow(event, organizer).andExpect { status { isOk() } }.body()

    private fun givenItsStandIsOpen(
        event: Link,
        organizer: String,
    ) {
        follow(pageOf(event, organizer).link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
        follow(pageOf(event, organizer).link("openTheStand"), organizer).andExpect { status { isNoContent() } }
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

    @Nested
    inner class StartLendingCupsEndpoint {
        // An unknown event gives no link to follow: these refusals are reached by building the URL.
        private fun startLendingCupsAtAnUnknownEvent(organizer: String? = null): ResultActionsDsl =
            mockMvc.put("/api/events/$UNKNOWN_ID/cup-lending") { organizer?.let { with(bearer(it)) } }

        @Test
        fun `should give a stand that lends no cups the link to start lending them, and neither to stop nor to set its cup deposit`() {
            // Given
            val organizer = logInAsOrganizer()

            // When
            val event = givenAnEventInPreparation(organizer)

            // Then
            assertThat(pageOf(event, organizer).link("startLendingCups")).isEqualTo(Link("${event.href}/cup-lending", "PUT"))
            follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false).andExpect {
                jsonPath("$._links.stopLendingCups") { doesNotExist() }
                jsonPath("$._links.setTheCupDeposit") { doesNotExist() }
            }
        }

        @Test
        fun `should start lending cups at the starting cup deposit by following its link and show it once read again`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            // When
            follow(pageOf(event, organizer).link("startLendingCups"), organizer).andExpect {
                status { isNoContent() }
                content { string("") }
            }

            // Then
            follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true)
        }

        @Test
        fun `should keep the cup deposit of a stand that started lending cups meanwhile`() {
            // Given the organizer read the event page, then set a cup deposit of 2,00 € from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val startLendingCups = pageOf(event, organizer).link("startLendingCups")
            follow(startLendingCups, organizer).andExpect { status { isNoContent() } }
            follow(pageOf(event, organizer).link("setTheCupDeposit"), organizer, cupDeposit(200)).andExpect { status { isNoContent() } }

            // When
            follow(startLendingCups, organizer).andExpect { status { isNoContent() } }

            // Then
            follow(event, organizer).andExpectCupDepositOf(200, lendsCups = true)
        }

        @Test
        fun `should refuse to start lending cups once the stand is open with its error code, and no longer give its link`() {
            // Given the organizer read the event page, then opened the stand from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val startLendingCups = pageOf(event, organizer).link("startLendingCups")
            givenItsStandIsOpen(event, organizer)

            // When / Then
            follow(startLendingCups, organizer).andExpectProblem(
                409,
                "Event not in preparation",
                "The event is no longer in preparation.",
                "EVENT_NOT_IN_PREPARATION",
            )
            follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false).andExpect {
                jsonPath("$.status") { value("OPEN") }
                jsonPath("$._links.startLendingCups") { doesNotExist() }
            }
        }

        @Test
        fun `should refuse to start lending cups when another organizer changed the event meanwhile`() {
            // Given the organizer has read the event page, then another organizer adds a crêpe
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val startLendingCups = pageOf(event, organizer).link("startLendingCups")
            anotherOrganizer.changeTheEventAfterTheNextRead { read ->
                (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
            }

            // When / Then
            follow(startLendingCups, organizer).andExpectProblem(
                409,
                "Event changed meanwhile",
                "Another change of the event was saved after it was read: read it again, then retry.",
                "EVENT_CHANGED_MEANWHILE",
            )
            follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
        }

        @Test
        fun `should refuse to start lending cups at the stand of an unknown event with its error code`() {
            startLendingCupsAtAnUnknownEvent(logInAsOrganizer())
                .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
        }

        @Test
        fun `should refuse to start lending cups without an organizer session`() {
            startLendingCupsAtAnUnknownEvent().andExpect { status { isUnauthorized() } }
        }

        @Test
        fun `should refuse to start lending cups at the stand of an event of another association as an unknown event`() {
            // Given the link of an event of another association
            val theirOrganizer = logInAsAnotherAssociation()
            val theirEvent = givenAnEventInPreparation(theirOrganizer)
            val startLendingCups = pageOf(theirEvent, theirOrganizer).link("startLendingCups")
            val id = theirEvent.href.substringAfterLast('/')

            // When / Then
            follow(startLendingCups, logInAsOrganizer())
                .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
            follow(theirEvent, theirOrganizer).andExpectCupDepositOf(0, lendsCups = false)
        }
    }

    @Nested
    inner class StopLendingCupsEndpoint {
        // An unknown event gives no link to follow: these refusals are reached by building the URL.
        private fun stopLendingCupsAtAnUnknownEvent(organizer: String? = null): ResultActionsDsl =
            mockMvc.delete("/api/events/$UNKNOWN_ID/cup-lending") { organizer?.let { with(bearer(it)) } }

        @Test
        fun `should give a stand that lends cups the links to stop lending them and to set its cup deposit, and no longer to start`() {
            // Given
            val organizer = logInAsOrganizer()

            // When
            val event = givenAnEventThatLendsCups(organizer)

            // Then
            val page = pageOf(event, organizer)
            assertThat(page.link("stopLendingCups")).isEqualTo(Link("${event.href}/cup-lending", "DELETE"))
            assertThat(page.link("setTheCupDeposit")).isEqualTo(Link("${event.href}/cup-deposit", "PUT"))
            follow(event, organizer).andExpect { jsonPath("$._links.startLendingCups") { doesNotExist() } }
        }

        @Test
        fun `should stop lending cups by following its link and show no cup deposit once read again`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventWithACupDepositOf(200, organizer)

            // When
            follow(pageOf(event, organizer).link("stopLendingCups"), organizer).andExpect {
                status { isNoContent() }
                content { string("") }
            }

            // Then
            follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
        }

        @Test
        fun `should leave a stand that stopped lending cups meanwhile without a cup deposit`() {
            // Given the organizer read the event page, then stopped lending cups from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventThatLendsCups(organizer)
            val stopLendingCups = pageOf(event, organizer).link("stopLendingCups")
            follow(stopLendingCups, organizer).andExpect { status { isNoContent() } }

            // When
            follow(stopLendingCups, organizer).andExpect { status { isNoContent() } }

            // Then
            follow(event, organizer).andExpectCupDepositOf(0, lendsCups = false)
        }

        @Test
        fun `should refuse to stop lending cups once the stand is open with its error code, and give no link of its cup deposit`() {
            // Given the organizer read the event page, then opened the stand from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventThatLendsCups(organizer)
            val stopLendingCups = pageOf(event, organizer).link("stopLendingCups")
            givenItsStandIsOpen(event, organizer)

            // When / Then
            follow(stopLendingCups, organizer).andExpectProblem(
                409,
                "Event not in preparation",
                "The event is no longer in preparation.",
                "EVENT_NOT_IN_PREPARATION",
            )
            follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true).andExpect {
                jsonPath("$.status") { value("OPEN") }
                jsonPath("$._links.stopLendingCups") { doesNotExist() }
                jsonPath("$._links.setTheCupDeposit") { doesNotExist() }
                jsonPath("$._links.startLendingCups") { doesNotExist() }
            }
        }

        @Test
        fun `should refuse to stop lending cups when another organizer changed the event meanwhile`() {
            // Given the organizer has read the event page, then another organizer adds a crêpe
            val organizer = logInAsOrganizer()
            val event = givenAnEventThatLendsCups(organizer)
            val stopLendingCups = pageOf(event, organizer).link("stopLendingCups")
            anotherOrganizer.changeTheEventAfterTheNextRead { read ->
                (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
            }

            // When / Then
            follow(stopLendingCups, organizer).andExpectProblem(
                409,
                "Event changed meanwhile",
                "Another change of the event was saved after it was read: read it again, then retry.",
                "EVENT_CHANGED_MEANWHILE",
            )
            follow(event, organizer).andExpectCupDepositOf(100, lendsCups = true)
        }

        @Test
        fun `should refuse to stop lending cups at the stand of an unknown event with its error code`() {
            stopLendingCupsAtAnUnknownEvent(logInAsOrganizer())
                .andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")
        }

        @Test
        fun `should refuse to stop lending cups without an organizer session`() {
            stopLendingCupsAtAnUnknownEvent().andExpect { status { isUnauthorized() } }
        }

        @Test
        fun `should refuse to stop lending cups at the stand of an event of another association as an unknown event`() {
            // Given the link of an event of another association
            val theirOrganizer = logInAsAnotherAssociation()
            val theirEvent = givenAnEventThatLendsCups(theirOrganizer)
            val stopLendingCups = pageOf(theirEvent, theirOrganizer).link("stopLendingCups")
            val id = theirEvent.href.substringAfterLast('/')

            // When / Then
            follow(stopLendingCups, logInAsOrganizer())
                .andExpectProblem(404, "Event not found", "No event has the id $id.", "EVENT_NOT_FOUND")
            follow(theirEvent, theirOrganizer).andExpectCupDepositOf(100, lendsCups = true)
        }
    }
}
