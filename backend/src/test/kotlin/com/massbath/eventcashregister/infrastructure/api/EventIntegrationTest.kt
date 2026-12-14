package com.massbath.eventcashregister.infrastructure.api

import org.hamcrest.Matchers.contains
import org.hamcrest.Matchers.matchesPattern
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.MockMvcResultMatchersDsl
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import tools.jackson.databind.json.JsonMapper
import java.time.Instant

class EventIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private fun prepareAnEvent(
        body: String,
        token: String? = null,
    ): ResultActionsDsl =
        mockMvc.post("/api/events") {
            token?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun anEvent(
        name: String,
        date: String,
    ) = """{"name": "$name", "date": "$date", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    /** Prepares the event and returns its id. */
    private fun givenAnEvent(
        name: String,
        date: String,
        organizer: String,
    ): String =
        prepareAnEvent(anEvent(name, date), organizer)
            .andExpect { status { isCreated() } }
            .body()
            .get("id")
            .asString()

    // The list of my events is an entry point of the front: its URL is one the front writes itself.
    private fun listMyEvents(token: String? = null): ResultActionsDsl = mockMvc.get("/api/events") { token?.let { with(bearer(it)) } }

    private fun listedEvent(
        id: String,
        name: String,
        date: String,
    ) = """
        {
          "id": "$id",
          "name": "$name",
          "date": "$date",
          "status": "IN_PREPARATION",
          "_links": { "self": { "href": "/api/events/$id", "method": "GET" } }
        }
        """

    private val collectionLinks =
        """
        "_links": {
          "self": { "href": "/api/events", "method": "GET" },
          "prepareAnEvent": { "href": "/api/events", "method": "POST" }
        }
        """

    private fun idOf(response: String): String = JsonMapper().readTree(response).get("id").asString()

    private fun villageFairWith(
        name: String = "Village fair",
        cashFloatCents: Long = 15_000,
        volunteerAccessCode: String = "4821",
    ) = """{"name": "$name", "date": "2027-06-14", "cashFloatCents": $cashFloatCents, "volunteerAccessCode": "$volunteerAccessCode"}"""

    private fun MockMvcResultMatchersDsl.refusalProblem(
        title: String,
        detail: String,
        vararg codes: String,
    ) {
        content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
        content {
            json(
                """
                {
                  "title": "$title",
                  "status": 400,
                  "detail": "$detail",
                  "instance": "/api/events",
                  "errors": [${codes.joinToString { "\"$it\"" }}]
                }
                """,
                JsonCompareMode.STRICT,
            )
        }
    }

    @Nested
    inner class PrepareAnEventEndpoint {
        @Test
        fun `should prepare an event and return its id and its link`() {
            val organizer = logInAsOrganizer()

            val response = prepareAnEvent(villageFair, organizer)

            val id = idOf(response.andReturn().response.contentAsString)
            response.andExpect {
                status { isCreated() }
                header { string("Location", "/api/events/$id") }
                content {
                    json(
                        """
                        {
                          "id": "$id",
                          "_links": { "self": { "href": "/api/events/$id", "method": "GET" } }
                        }
                        """,
                        JsonCompareMode.STRICT,
                    )
                }
                jsonPath("$.id") { value(matchesPattern("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")) }
            }
        }

        @Test
        fun `should refuse an event without a name with its error code`() {
            prepareAnEvent(villageFairWith(name = "   "), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                refusalProblem("Empty event name", "The name of the event cannot be empty.", "EMPTY_EVENT_NAME")
            }
        }

        @Test
        fun `should refuse an event name longer than 80 characters with its error code`() {
            prepareAnEvent(villageFairWith(name = "A".repeat(81)), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                refusalProblem(
                    "Event name too long",
                    "The name of the event cannot be longer than 80 characters.",
                    "EVENT_NAME_TOO_LONG",
                )
            }
        }

        @Test
        fun `should refuse a negative cash float with its error code`() {
            prepareAnEvent(villageFairWith(cashFloatCents = -1_000), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                refusalProblem("Negative cash float", "The cash float cannot be negative.", "NEGATIVE_CASH_FLOAT")
            }
        }

        @Test
        fun `should refuse an invalid volunteer access code with its error code`() {
            prepareAnEvent(villageFairWith(volunteerAccessCode = "ab12"), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                refusalProblem(
                    "Invalid volunteer access code",
                    "The volunteer access code must have 4 to 6 digits.",
                    "INVALID_VOLUNTEER_ACCESS_CODE",
                )
            }
        }

        @Test
        fun `should return every error code at once`() {
            val body = villageFairWith(name = "", cashFloatCents = -1_000, volunteerAccessCode = "12")

            prepareAnEvent(body, logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                refusalProblem(
                    "Request rejected",
                    "Every listed error must be fixed.",
                    "EMPTY_EVENT_NAME",
                    "NEGATIVE_CASH_FLOAT",
                    "INVALID_VOLUNTEER_ACCESS_CODE",
                )
            }
        }

        @Test
        fun `should refuse a malformed event date`() {
            val body =
                """{"name": "Village fair", "date": "14/06/2027", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

            prepareAnEvent(body, logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.status") { value(400) }
            }
        }

        @Test
        fun `should refuse to prepare an event without an organizer session`() {
            prepareAnEvent(villageFair).andExpect {
                status { isUnauthorized() }
                content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.title") { value("Organizer session required") }
            }
        }
    }

    @Nested
    inner class ShowAnEventEndpoint {
        @Test
        fun `should show a prepared event in preparation with an empty menu, no cup lending, a payment terminal and its links`() {
            // Given an association with no other event, so that no stand setup is offered to copy
            val organizer = logInAsAnotherAssociation()
            val prepared = prepareAnEvent(villageFair, organizer).body()
            val id = prepared.get("id").asString()

            // When / Then
            follow(prepared.link("self"), organizer).andExpect {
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
                          "status": "IN_PREPARATION",
                          "cupDepositCents": 0,
                          "lendsCups": false,
                          "paymentTerminal": "AVAILABLE",
                          "menu": [],
                          "standSetupsToCopy": [],
                          "_links": {
                            "self": { "href": "/api/events/$id", "method": "GET" },
                            "addAMenuItem": { "href": "/api/events/$id/menu/items", "method": "POST" },
                            "startLendingCups": { "href": "/api/events/$id/cup-lending", "method": "PUT" },
                            "setThePaymentTerminal": { "href": "/api/events/$id/payment-terminal", "method": "PUT" }
                          }
                        }
                        """,
                        JsonCompareMode.STRICT,
                    )
                }
            }
        }

        @Test
        fun `should give each menu item of an event in preparation its links to revise and remove it`() {
            // Given
            val organizer = logInAsOrganizer()
            val self = prepareAnEvent(villageFair, organizer).body().link("self")
            val addAMenuItem = follow(self, organizer).body().link("addAMenuItem")
            val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
            val itemId = follow(addAMenuItem, organizer, lemonade).body().get("id").asString()

            // When / Then
            follow(self, organizer).andExpect {
                status { isOk() }
                content {
                    json(
                        """
                        {"menu": [
                          {
                            "id": "$itemId",
                            "name": "Lemonade 25 cl",
                            "category": "DRINK",
                            "priceCents": 200,
                            "_links": {
                              "reviseAMenuItem": { "href": "${self.href}/menu/items/$itemId", "method": "PUT" },
                              "removeAMenuItem": { "href": "${self.href}/menu/items/$itemId", "method": "DELETE" }
                            }
                          }
                        ]}
                        """,
                        JsonCompareMode.LENIENT,
                    )
                }
                jsonPath("$.menu[0].length()") { value(5) }
                jsonPath("$.menu[0]._links.length()") { value(2) }
            }
        }

        @Test
        fun `should offer the link to open the stand of an event in preparation whose menu holds an item`() {
            // Given
            val organizer = logInAsOrganizer()
            val self = prepareAnEvent(villageFair, organizer).body().link("self")
            val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
            follow(follow(self, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }

            // When / Then
            follow(self, organizer).andExpect {
                status { isOk() }
                jsonPath("$.status") { value("IN_PREPARATION") }
                jsonPath("$._links.openTheStand.href") { value("${self.href}/opening") }
                jsonPath("$._links.openTheStand.method") { value("POST") }
                jsonPath("$.cashRegisterPath") { doesNotExist() }
            }
        }

        @Test
        fun `should find no event for an unknown id`() {
            mockMvc
                .get("/api/events/00000000-0000-0000-0000-000000000000") { with(bearer(logInAsOrganizer())) }
                .andExpect {
                    status { isNotFound() }
                    content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                    content {
                        json(
                            """
                            {
                              "title": "Event not found",
                              "status": 404,
                              "detail": "No event has the id 00000000-0000-0000-0000-000000000000.",
                              "instance": "/api/events/00000000-0000-0000-0000-000000000000",
                              "errors": ["EVENT_NOT_FOUND"]
                            }
                            """,
                            JsonCompareMode.STRICT,
                        )
                    }
                }
        }

        @Test
        fun `should refuse to show an event of another association as an unknown event`() {
            // Given
            val theirEvent = prepareAnEvent(villageFair, logInAsAnotherAssociation()).body()
            val id = theirEvent.get("id").asString()

            // When / Then
            follow(theirEvent.link("self"), logInAsOrganizer()).andExpect {
                status { isNotFound() }
                content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                content {
                    json(
                        """
                        {
                          "title": "Event not found",
                          "status": 404,
                          "detail": "No event has the id $id.",
                          "instance": "/api/events/$id",
                          "errors": ["EVENT_NOT_FOUND"]
                        }
                        """,
                        JsonCompareMode.STRICT,
                    )
                }
            }
        }

        @Test
        fun `should refuse to show an event without an organizer session`() {
            mockMvc
                .get("/api/events/00000000-0000-0000-0000-000000000000")
                .andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class ListMyEventsEndpoint {
        @Test
        fun `should list the events of the association, upcoming first, each with its link, and the link to prepare an event`() {
            // Given today is 04/12/2026
            clock.setTo(Instant.parse("2026-12-04T10:00:00Z"))
            val organizer = logInAsAnotherAssociation()
            val schoolFair = givenAnEvent("School fair", "2027-06-14", organizer)
            val lotto = givenAnEvent("Lotto", "2027-02-02", organizer)
            val fleaMarket = givenAnEvent("Flea market", "2027-02-02", organizer)
            val christmasMarket = givenAnEvent("Christmas market", "2026-12-04", organizer)
            val carBootSale = givenAnEvent("Car boot sale", "2026-09-01", organizer)
            val villageFair = givenAnEvent("Village fair", "2026-06-20", organizer)

            // When / Then
            listMyEvents(organizer).andExpect {
                status { isOk() }
                content { contentType(MediaType.APPLICATION_JSON) }
                content {
                    json(
                        """
                        {
                          "events": [
                            ${listedEvent(christmasMarket, "Christmas market", "2026-12-04")},
                            ${listedEvent(fleaMarket, "Flea market", "2027-02-02")},
                            ${listedEvent(lotto, "Lotto", "2027-02-02")},
                            ${listedEvent(schoolFair, "School fair", "2027-06-14")},
                            ${listedEvent(carBootSale, "Car boot sale", "2026-09-01")},
                            ${listedEvent(villageFair, "Village fair", "2026-06-20")}
                          ],
                          $collectionLinks
                        }
                        """,
                        JsonCompareMode.STRICT,
                    )
                }
            }
        }

        @Test
        fun `should list no event, with the link to prepare one, for an association without events`() {
            listMyEvents(logInAsAnotherAssociation()).andExpect {
                status { isOk() }
                content { json("""{ "events": [], $collectionLinks }""", JsonCompareMode.STRICT) }
            }
        }

        @Test
        fun `should list the event the organizer prepared once logged in`() {
            // Given
            val organizer = logInAsOrganizer()
            val id = givenAnEvent("Summer festival", "2027-07-14", organizer)

            // When / Then
            listMyEvents(organizer).andExpect {
                status { isOk() }
                jsonPath("$.events[?(@.id == '$id')].name") { value(contains("Summer festival")) }
            }
        }

        @Test
        fun `should not list the events of another association`() {
            // Given
            val organizer = logInAsAnotherAssociation()
            val ours = givenAnEvent("Christmas market", "2026-12-04", organizer)
            givenAnEvent("Flea market", "2027-02-02", logInAsAnotherAssociation())

            // When / Then
            listMyEvents(organizer).andExpect {
                status { isOk() }
                jsonPath("$.events[*].id") { value(contains(ours)) }
            }
        }

        @Test
        fun `should open a listed event by following its link`() {
            // Given
            val organizer = logInAsAnotherAssociation()
            val id = givenAnEvent("Christmas market", "2026-12-04", organizer)
            val listed = listMyEvents(organizer).body().get("events").first()

            // When / Then
            follow(listed.link("self"), organizer).andExpect {
                status { isOk() }
                jsonPath("$.id") { value(id) }
                jsonPath("$.name") { value("Christmas market") }
            }
        }

        @Test
        fun `should prepare an event by following the link of the list`() {
            // Given
            val organizer = logInAsAnotherAssociation()
            val prepareAnEvent = listMyEvents(organizer).body().link("prepareAnEvent")

            // When
            follow(prepareAnEvent, organizer, anEvent("Christmas market", "2026-12-04")).andExpect { status { isCreated() } }

            // Then
            listMyEvents(organizer).andExpect { jsonPath("$.events[*].name") { value(contains("Christmas market")) } }
        }

        @Test
        fun `should list an event whose stand is open as open`() {
            // Given
            val organizer = logInAsAnotherAssociation()
            val self = prepareAnEvent(anEvent("Christmas market", "2026-12-04"), organizer).body().link("self")
            val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
            follow(follow(self, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
            follow(follow(self, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }

            // When / Then
            listMyEvents(organizer).andExpect {
                status { isOk() }
                jsonPath("$.events[0].name") { value("Christmas market") }
                jsonPath("$.events[0].status") { value("OPEN") }
            }
        }

        @Test
        fun `should list an event whose stand is closed as closed`() {
            // Given
            val organizer = logInAsAnotherAssociation()
            val self = prepareAnEvent(anEvent("Christmas market", "2026-12-04"), organizer).body().link("self")
            val lemonade = """{"name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}"""
            follow(follow(self, organizer).body().link("addAMenuItem"), organizer, lemonade).andExpect { status { isCreated() } }
            follow(follow(self, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }
            follow(follow(self, organizer).body().link("closeTheStand"), organizer).andExpect { status { isNoContent() } }

            // When / Then
            listMyEvents(organizer).andExpect {
                status { isOk() }
                jsonPath("$.events[0].name") { value("Christmas market") }
                jsonPath("$.events[0].status") { value("CLOSED") }
            }
        }

        @Test
        fun `should refuse to list events without an organizer session`() {
            listMyEvents().andExpect {
                status { isUnauthorized() }
                content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.title") { value("Organizer session required") }
            }
        }

        @Test
        fun `should refuse to list events with a session token whose subject is not an association`() {
            listMyEvents(sessionTokenFor(subject = "organizer")).andExpect { status { isUnauthorized() } }
        }
    }
}
