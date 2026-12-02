package com.massbath.eventcashregister.infrastructure.api

import org.hamcrest.Matchers.matchesPattern
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpSession
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import tools.jackson.databind.json.JsonMapper

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class MenuApiTest : ApiTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private fun item(
        name: String = "Lemonade 25 cl",
        category: String = "DRINK",
        priceCents: Long = 200,
        servedInCup: Boolean = true,
    ) = """{"name": "$name", "category": "$category", "priceCents": $priceCents, "servedInCup": $servedInCup}"""

    private fun idOf(response: String): String = JsonMapper().readTree(response).get("id").asString()

    private fun givenAnEventInPreparation(organizer: MockHttpSession): String =
        idOf(
            mockMvc
                .post("/api/events") {
                    with(xsrfToken())
                    session = organizer
                    contentType = MediaType.APPLICATION_JSON
                    content = villageFair
                }.andExpect { status { isCreated() } }
                .andReturn()
                .response
                .contentAsString,
        )

    private fun addAMenuItem(
        eventId: String,
        body: String,
        session: MockHttpSession? = null,
    ): ResultActionsDsl =
        mockMvc.post("/api/events/$eventId/menu/items") {
            with(xsrfToken())
            session?.let { this.session = it }
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun givenAnItem(
        eventId: String,
        organizer: MockHttpSession,
        body: String = item(),
    ): String =
        idOf(
            addAMenuItem(eventId, body, organizer)
                .andExpect { status { isCreated() } }
                .andReturn()
                .response
                .contentAsString,
        )

    private fun reviseAMenuItem(
        eventId: String,
        itemId: String,
        body: String,
        session: MockHttpSession? = null,
    ): ResultActionsDsl =
        mockMvc.put("/api/events/$eventId/menu/items/$itemId") {
            with(xsrfToken())
            session?.let { this.session = it }
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun removeAMenuItem(
        eventId: String,
        itemId: String,
        session: MockHttpSession? = null,
    ): ResultActionsDsl =
        mockMvc.delete("/api/events/$eventId/menu/items/$itemId") {
            with(xsrfToken())
            session?.let { this.session = it }
        }

    private fun menuOf(
        eventId: String,
        organizer: MockHttpSession,
    ): ResultActionsDsl = mockMvc.get("/api/events/$eventId") { session = organizer }

    private fun ResultActionsDsl.andExpectErrors(
        statusCode: Int,
        vararg codes: String,
    ): ResultActionsDsl =
        andExpect {
            status { isEqualTo(statusCode) }
            content {
                json("""{"errors": [${codes.joinToString { "\"$it\"" }}]}""", JsonCompareMode.STRICT)
            }
        }

    @Nested
    inner class AddAMenuItemEndpoint {
        @Test
        fun `should add an item to the menu and return its id`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(), organizer).andExpect {
                status { isCreated() }
                jsonPath("$.id") { value(matchesPattern("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")) }
                jsonPath("$.length()") { value(1) }
                header { string("Location", matchesPattern("/api/events/$eventId/menu/items/[0-9a-f-]{36}")) }
            }
        }

        @Test
        fun `should show the added item on the event page`() {
            // Given
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            // When
            val itemId = givenAnItem(eventId, organizer, item("Lemonade 25 cl", "DRINK", 200, servedInCup = true))

            // Then
            menuOf(eventId, organizer).andExpect {
                status { isOk() }
                content {
                    json(
                        """
                        {"menu": [
                          {"id": "$itemId", "name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200, "servedInCup": true}
                        ]}
                        """,
                        JsonCompareMode.LENIENT,
                    )
                }
                jsonPath("$.menu.length()") { value(1) }
                jsonPath("$.menu[0].length()") { value(5) }
            }
        }

        @Test
        fun `should refuse an item priced at zero with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(priceCents = 0), organizer).andExpectErrors(400, "INVALID_PRICE")
        }

        @Test
        fun `should refuse an item without a name with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(name = "   "), organizer).andExpectErrors(400, "EMPTY_MENU_ITEM_NAME")
        }

        @Test
        fun `should refuse an item name longer than 40 characters with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(name = "A".repeat(41)), organizer).andExpectErrors(400, "MENU_ITEM_NAME_TOO_LONG")
        }

        @Test
        fun `should return every error code at once`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(name = "", priceCents = 0), organizer)
                .andExpectErrors(400, "EMPTY_MENU_ITEM_NAME", "INVALID_PRICE")
        }

        @Test
        fun `should refuse an unknown category`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(category = "DESSERT"), organizer).andExpect { status { isBadRequest() } }
        }

        @Test
        fun `should refuse an item already on the menu with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            givenAnItem(eventId, organizer, item(name = "Cola 33 cl"))

            addAMenuItem(eventId, item(name = "cola 33 cl"), organizer).andExpectErrors(409, "MENU_ITEM_NAME_ALREADY_TAKEN")
        }

        @Test
        fun `should refuse to add an item to an unknown event`() {
            addAMenuItem(UNKNOWN_ID, item(), logInAsOrganizer()).andExpectErrors(404, "EVENT_NOT_FOUND")
        }

        @Test
        fun `should refuse to add an item without an organizer session`() {
            addAMenuItem(UNKNOWN_ID, item()).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class ReviseAMenuItemEndpoint {
        @Test
        fun `should revise an item and show it under the same id`() {
            // Given
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(eventId, organizer, item(name = "Lemonade 25cl", priceCents = 200))

            // When
            reviseAMenuItem(eventId, itemId, item(name = "Lemonade 25 cl", priceCents = 250), organizer)
                .andExpect { status { isNoContent() } }

            // Then
            menuOf(eventId, organizer).andExpect {
                content {
                    json(
                        """
                        {"menu": [
                          {"id": "$itemId", "name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 250, "servedInCup": true}
                        ]}
                        """,
                        JsonCompareMode.LENIENT,
                    )
                }
                jsonPath("$.menu.length()") { value(1) }
            }
        }

        @Test
        fun `should refuse a revision priced at zero with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(eventId, organizer)

            reviseAMenuItem(eventId, itemId, item(priceCents = 0), organizer).andExpectErrors(400, "INVALID_PRICE")
        }

        @Test
        fun `should refuse a revision to a name already on the menu with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            givenAnItem(eventId, organizer, item(name = "Cola 33 cl"))
            val lemonadeId = givenAnItem(eventId, organizer, item(name = "Lemonade 25 cl"))

            reviseAMenuItem(eventId, lemonadeId, item(name = "Cola 33 cl"), organizer)
                .andExpectErrors(409, "MENU_ITEM_NAME_ALREADY_TAKEN")
        }

        @Test
        fun `should refuse to revise an unknown item with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            reviseAMenuItem(eventId, UNKNOWN_ID, item(), organizer).andExpectErrors(404, "MENU_ITEM_NOT_FOUND")
        }

        @Test
        fun `should refuse to revise an item of an unknown event with its error code`() {
            reviseAMenuItem(UNKNOWN_ID, UNKNOWN_ID, item(), logInAsOrganizer()).andExpectErrors(404, "EVENT_NOT_FOUND")
        }

        @Test
        fun `should refuse to revise an item without an organizer session`() {
            reviseAMenuItem(UNKNOWN_ID, UNKNOWN_ID, item()).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class RemoveAMenuItemEndpoint {
        @Test
        fun `should remove an item from the menu`() {
            // Given
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(eventId, organizer)

            // When
            removeAMenuItem(eventId, itemId, organizer).andExpect { status { isNoContent() } }

            // Then
            menuOf(eventId, organizer).andExpect { jsonPath("$.menu.length()") { value(0) } }
        }

        @Test
        fun `should refuse to remove an unknown item with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            removeAMenuItem(eventId, UNKNOWN_ID, organizer).andExpectErrors(404, "MENU_ITEM_NOT_FOUND")
        }

        @Test
        fun `should refuse to remove an item of an unknown event with its error code`() {
            removeAMenuItem(UNKNOWN_ID, UNKNOWN_ID, logInAsOrganizer()).andExpectErrors(404, "EVENT_NOT_FOUND")
        }

        @Test
        fun `should refuse to remove an item without an organizer session`() {
            removeAMenuItem(UNKNOWN_ID, UNKNOWN_ID).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class ShowTheMenu {
        @Test
        fun `should show the menu in order of addition`() {
            // Given
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            val crepeId = givenAnItem(eventId, organizer, item("Crêpe", "FOOD", 300, servedInCup = false))
            val coffeeId = givenAnItem(eventId, organizer, item("Coffee", "DRINK", 150, servedInCup = false))
            val lemonadeId = givenAnItem(eventId, organizer, item("Lemonade 25 cl", "DRINK", 200, servedInCup = true))

            // When / Then
            menuOf(eventId, organizer).andExpect {
                jsonPath("$.menu.length()") { value(3) }
                jsonPath("$.menu[0].id") { value(crepeId) }
                jsonPath("$.menu[1].id") { value(coffeeId) }
                jsonPath("$.menu[2].id") { value(lemonadeId) }
            }
        }
    }
}
