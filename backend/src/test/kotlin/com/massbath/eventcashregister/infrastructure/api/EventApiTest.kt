package com.massbath.eventcashregister.infrastructure.api

import org.hamcrest.Matchers.matchesPattern
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpSession
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import tools.jackson.databind.json.JsonMapper

class EventApiTest : ApiTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private fun prepareAnEvent(
        body: String,
        session: MockHttpSession? = null,
    ): ResultActionsDsl =
        mockMvc.post("/api/events") {
            with(csrf())
            session?.let { this.session = it }
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun idOf(response: String): String = JsonMapper().readTree(response).get("id").asString()

    private fun villageFairWith(
        name: String = "Village fair",
        cashFloatCents: Long = 15_000,
        volunteerAccessCode: String = "4821",
    ) = """{"name": "$name", "date": "2027-06-14", "cashFloatCents": $cashFloatCents, "volunteerAccessCode": "$volunteerAccessCode"}"""

    @Nested
    inner class PrepareAnEventEndpoint {
        @Test
        fun `should prepare an event and return its id`() {
            val organizer = logInAsOrganizer()

            prepareAnEvent(villageFair, organizer).andExpect {
                status { isCreated() }
                jsonPath("$.id") { value(matchesPattern("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")) }
                jsonPath("$.length()") { value(1) }
            }
        }

        @Test
        fun `should refuse an event without a name with its error code`() {
            prepareAnEvent(villageFairWith(name = "   "), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                content { json("""{"errors": ["EMPTY_EVENT_NAME"]}""", JsonCompareMode.STRICT) }
            }
        }

        @Test
        fun `should refuse an event name longer than 80 characters with its error code`() {
            prepareAnEvent(villageFairWith(name = "A".repeat(81)), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                content { json("""{"errors": ["EVENT_NAME_TOO_LONG"]}""", JsonCompareMode.STRICT) }
            }
        }

        @Test
        fun `should refuse a negative cash float with its error code`() {
            prepareAnEvent(villageFairWith(cashFloatCents = -1_000), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                content { json("""{"errors": ["NEGATIVE_CASH_FLOAT"]}""", JsonCompareMode.STRICT) }
            }
        }

        @Test
        fun `should refuse an invalid volunteer access code with its error code`() {
            prepareAnEvent(villageFairWith(volunteerAccessCode = "ab12"), logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                content { json("""{"errors": ["INVALID_VOLUNTEER_ACCESS_CODE"]}""", JsonCompareMode.STRICT) }
            }
        }

        @Test
        fun `should return every error code at once`() {
            val body = villageFairWith(name = "", cashFloatCents = -1_000, volunteerAccessCode = "12")

            prepareAnEvent(body, logInAsOrganizer()).andExpect {
                status { isBadRequest() }
                content {
                    json(
                        """{"errors": ["EMPTY_EVENT_NAME", "NEGATIVE_CASH_FLOAT", "INVALID_VOLUNTEER_ACCESS_CODE"]}""",
                        JsonCompareMode.STRICT,
                    )
                }
            }
        }

        @Test
        fun `should refuse a malformed event date`() {
            val body =
                """{"name": "Village fair", "date": "14/06/2027", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

            prepareAnEvent(body, logInAsOrganizer()).andExpect { status { isBadRequest() } }
        }

        @Test
        fun `should refuse to prepare an event without an organizer session`() {
            prepareAnEvent(villageFair).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class ShowAnEventEndpoint {
        @Test
        fun `should show a prepared event in preparation with its volunteer access code and an empty menu`() {
            // Given
            val organizer = logInAsOrganizer()
            val id = idOf(prepareAnEvent(villageFair, organizer).andReturn().response.contentAsString)

            // When / Then
            mockMvc.get("/api/events/$id") { session = organizer }.andExpect {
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
                          "menu": []
                        }
                        """,
                        JsonCompareMode.STRICT,
                    )
                }
            }
        }

        @Test
        fun `should find no event for an unknown id`() {
            mockMvc
                .get("/api/events/00000000-0000-0000-0000-000000000000") { session = logInAsOrganizer() }
                .andExpect { status { isNotFound() } }
        }

        @Test
        fun `should refuse to show an event without an organizer session`() {
            mockMvc
                .get("/api/events/00000000-0000-0000-0000-000000000000")
                .andExpect { status { isUnauthorized() } }
        }
    }
}
