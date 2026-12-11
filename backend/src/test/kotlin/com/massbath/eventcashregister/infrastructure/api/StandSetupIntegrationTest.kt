package com.massbath.eventcashregister.infrastructure.api

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.post

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

/** Each test logs in for an association of its own, so that the events of other tests are not offered to copy. */
class StandSetupIntegrationTest : IntegrationTest() {
    private val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
    private val crepe = """{"name": "Crêpe", "category": "FOOD", "priceCents": 250}"""

    /** Returns the link to the prepared event, as the front receives it. */
    private fun givenAnEventInPreparation(
        organizer: String,
        name: String,
        date: String,
    ): Link =
        mockMvc
            .post("/api/events") {
                with(bearer(organizer))
                contentType = MediaType.APPLICATION_JSON
                content = """{"name": "$name", "date": "$date", "cashFloatCents": 5000, "volunteerAccessCode": "4821"}"""
            }.andExpect { status { isCreated() } }
            .body()
            .link("self")

    private fun add(
        item: String,
        event: Link,
        organizer: String,
    ) {
        follow(follow(event, organizer).body().link("addAMenuItem"), organizer, item).andExpect { status { isCreated() } }
    }

    /** « School fair 2026 »: two items, a cup deposit of 2,00 € and no payment terminal. */
    private fun givenSchoolFair2026(organizer: String): Link {
        val event = givenAnEventInPreparation(organizer, "School fair 2026", "2026-06-13")
        add(lemonade, event, organizer)
        add(crepe, event, organizer)
        follow(follow(event, organizer).body().link("startLendingCups"), organizer).andExpect { status { isNoContent() } }
        follow(follow(event, organizer).body().link("setTheCupDeposit"), organizer, """{"cupDepositCents": 200}""")
            .andExpect { status { isNoContent() } }
        follow(follow(event, organizer).body().link("setThePaymentTerminal"), organizer, """{"paymentTerminal": "NONE"}""")
            .andExpect { status { isNoContent() } }
        return event
    }

    private fun copyAStandSetupLinkOf(
        event: Link,
        organizer: String,
    ): Link {
        val setup = follow(event, organizer).body().get("standSetupsToCopy").first()
        val link = setup.get("_links").get("copyAStandSetup")
        return Link(link.get("href").asString(), link.get("method").asString())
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
    fun `should offer the stand setup of another event of the association, with its link to copy it`() {
        // Given
        val organizer = logInAsAnotherAssociation()
        val source = givenSchoolFair2026(organizer)
        val sourceId = source.href.substringAfterLast('/')
        val event = givenAnEventInPreparation(organizer, "School fair 2027", "2027-06-12")
        val id = event.href.substringAfterLast('/')

        // When / Then
        follow(event, organizer).andExpect {
            status { isOk() }
            content {
                json(
                    """
                    {
                      "standSetupsToCopy": [
                        {
                          "eventId": "$sourceId",
                          "name": "School fair 2026",
                          "date": "2026-06-13",
                          "menuItemCount": 2,
                          "cupDepositCents": 200,
                          "lendsCups": true,
                          "paymentTerminal": "NONE",
                          "_links": {
                            "copyAStandSetup": { "href": "/api/events/$id/stand-setup/copied-from/$sourceId", "method": "POST" }
                          }
                        }
                      ]
                    }
                    """,
                    JsonCompareMode.LENIENT,
                )
            }
        }
    }

    @Test
    fun `should copy the stand setup by following its link`() {
        // Given
        val organizer = logInAsAnotherAssociation()
        givenSchoolFair2026(organizer)
        val event = givenAnEventInPreparation(organizer, "School fair 2027", "2027-06-12")

        // When
        follow(copyAStandSetupLinkOf(event, organizer), organizer).andExpect {
            status { isNoContent() }
            content { string("") }
        }

        // Then
        val copied = follow(event, organizer).body()
        val names =
            copied
                .get("menu")
                .iterator()
                .asSequence()
                .map { it.get("name").asString() }
                .toList()
        assertThat(names).containsExactly("Lemonade 25 cl", "Crêpe")
        assertThat(copied.get("cupDepositCents").asLong()).isEqualTo(200)
        assertThat(copied.get("paymentTerminal").asString()).isEqualTo("NONE")
        assertThat(copied.get("standSetupsToCopy")).isEmpty()
    }

    @Test
    fun `should refuse the copy into a menu no longer empty with its error code`() {
        // Given
        val organizer = logInAsAnotherAssociation()
        givenSchoolFair2026(organizer)
        val event = givenAnEventInPreparation(organizer, "School fair 2027", "2027-06-12")
        val copyAStandSetup = copyAStandSetupLinkOf(event, organizer)
        add("""{"name": "Coffee", "category": "DRINK", "priceCents": 150}""", event, organizer)

        // When / Then
        follow(copyAStandSetup, organizer)
            .andExpectProblem(409, "Menu not empty", "A stand setup is copied only into an empty menu.", "MENU_NOT_EMPTY")
    }

    @Test
    fun `should refuse to copy from an event whose menu was emptied meanwhile with its error code`() {
        // Given
        val organizer = logInAsAnotherAssociation()
        val source = givenAnEventInPreparation(organizer, "School fair 2026", "2026-06-13")
        add(lemonade, source, organizer)
        val event = givenAnEventInPreparation(organizer, "School fair 2027", "2027-06-12")
        val copyAStandSetup = copyAStandSetupLinkOf(event, organizer)
        follow(
            follow(source, organizer)
                .body()
                .get("menu")
                .first()
                .link("removeAMenuItem"),
            organizer,
        ).andExpect { status { isNoContent() } }

        // When / Then
        follow(copyAStandSetup, organizer)
            .andExpectProblem(409, "Nothing to copy", "The event copied from has no item on its menu.", "NOTHING_TO_COPY")
    }

    @Test
    fun `should refuse to copy from the event of another association as not found`() {
        // Given
        val theirOrganizer = logInAsAnotherAssociation()
        val theirs = givenSchoolFair2026(theirOrganizer)
        val theirId = theirs.href.substringAfterLast('/')
        val organizer = logInAsAnotherAssociation()
        val event = givenAnEventInPreparation(organizer, "School fair 2027", "2027-06-12")
        val id = event.href.substringAfterLast('/')

        // When / Then: no link leads there, so the URL is built
        mockMvc
            .post("/api/events/$id/stand-setup/copied-from/$theirId") { with(bearer(organizer)) }
            .andExpectProblem(404, "Event not found", "No event has the id $theirId.", "EVENT_NOT_FOUND")
        assertThat(follow(event, organizer).body().get("menu")).isEmpty()
    }

    @Test
    fun `should refuse to copy without an organizer session`() {
        mockMvc.post("/api/events/$UNKNOWN_ID/stand-setup/copied-from/$UNKNOWN_ID").andExpect { status { isUnauthorized() } }
    }
}
