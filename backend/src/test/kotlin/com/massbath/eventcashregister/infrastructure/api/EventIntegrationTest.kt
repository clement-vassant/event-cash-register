package com.massbath.eventcashregister.infrastructure.api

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
        fun `should show a prepared event in preparation with its volunteer access code, an empty menu, no cup lending and its links`() {
            // Given
            val organizer = logInAsOrganizer()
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
                          "menu": [],
                          "_links": {
                            "self": { "href": "/api/events/$id", "method": "GET" },
                            "addAMenuItem": { "href": "/api/events/$id/menu/items", "method": "POST" },
                            "setTheCupDeposit": { "href": "/api/events/$id/cup-deposit", "method": "PUT" }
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
        fun `should refuse to show an event without an organizer session`() {
            mockMvc
                .get("/api/events/00000000-0000-0000-0000-000000000000")
                .andExpect { status { isUnauthorized() } }
        }
    }
}
