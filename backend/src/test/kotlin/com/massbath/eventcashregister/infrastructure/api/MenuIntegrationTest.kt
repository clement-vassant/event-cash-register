package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.hamcrest.Matchers.matchesPattern
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import tools.jackson.databind.json.JsonMapper

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class MenuIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private fun item(
        name: String = "Lemonade 25 cl",
        category: String = "DRINK",
        priceCents: Long = 200,
        servedInCup: Boolean = true,
    ) = """{"name": "$name", "category": "$category", "priceCents": $priceCents, "servedInCup": $servedInCup}"""

    private fun idOf(response: String): String = JsonMapper().readTree(response).get("id").asString()

    private fun givenAnEventInPreparation(organizer: String): String =
        idOf(
            mockMvc
                .post("/api/events") {
                    with(bearer(organizer))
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
        organizer: String? = null,
    ): ResultActionsDsl =
        mockMvc.post("/api/events/$eventId/menu/items") {
            organizer?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun givenAnItem(
        eventId: String,
        organizer: String,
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
        organizer: String? = null,
    ): ResultActionsDsl =
        mockMvc.put("/api/events/$eventId/menu/items/$itemId") {
            organizer?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = body
        }

    private fun removeAMenuItem(
        eventId: String,
        itemId: String,
        organizer: String? = null,
    ): ResultActionsDsl =
        mockMvc.delete("/api/events/$eventId/menu/items/$itemId") {
            organizer?.let { with(bearer(it)) }
        }

    private fun menuOf(
        eventId: String,
        organizer: String,
    ): ResultActionsDsl = mockMvc.get("/api/events/$eventId") { with(bearer(organizer)) }

    private fun ResultActionsDsl.andExpectProblem(
        statusCode: Int,
        title: String,
        detail: String,
        vararg codes: String,
    ): ResultActionsDsl {
        val instance = andReturn().request.requestURI
        return andExpect {
            status { isEqualTo(statusCode) }
            content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
            content {
                json(
                    """
                    {
                      "title": "$title",
                      "status": $statusCode,
                      "detail": "$detail",
                      "instance": "$instance",
                      "errors": [${codes.joinToString { "\"$it\"" }}]
                    }
                    """,
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    private fun ResultActionsDsl.andExpectMenuItemRefused(vararg codes: String) =
        andExpectProblem(400, "Menu item refused", "The menu item cannot be saved until every listed error is fixed.", *codes)

    private fun ResultActionsDsl.andExpectNameAlreadyTaken() =
        andExpectProblem(
            409,
            "Menu item name already taken",
            "Another item of the menu already has this name.",
            "MENU_ITEM_NAME_ALREADY_TAKEN",
        )

    private fun ResultActionsDsl.andExpectUnknownEvent() =
        andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")

    private fun ResultActionsDsl.andExpectUnknownMenuItem() =
        andExpectProblem(404, "Menu item not found", "The menu has no item with the id $UNKNOWN_ID.", "MENU_ITEM_NOT_FOUND")

    private fun ResultActionsDsl.andExpectEventChangedMeanwhile() =
        andExpectProblem(
            409,
            "Event changed meanwhile",
            "Another change of the event was saved after it was read: read it again, then retry.",
            "EVENT_CHANGED_MEANWHILE",
        )

    private fun givenAnotherOrganizerAddsACrepeMeanwhile() =
        anotherOrganizer.changeTheEventAfterTheNextRead { read ->
            (read as EventInPreparation).addMenuItem(MenuItemId.generate(), crepe).getOrNull()!!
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

            addAMenuItem(eventId, item(priceCents = 0), organizer).andExpectMenuItemRefused("INVALID_PRICE")
        }

        @Test
        fun `should refuse an item without a name with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(name = "   "), organizer).andExpectMenuItemRefused("EMPTY_MENU_ITEM_NAME")
        }

        @Test
        fun `should refuse an item name longer than 40 characters with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(name = "A".repeat(41)), organizer).andExpectMenuItemRefused("MENU_ITEM_NAME_TOO_LONG")
        }

        @Test
        fun `should return every error code at once`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(name = "", priceCents = 0), organizer)
                .andExpectMenuItemRefused("EMPTY_MENU_ITEM_NAME", "INVALID_PRICE")
        }

        @Test
        fun `should refuse an unknown category`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            addAMenuItem(eventId, item(category = "DESSERT"), organizer).andExpect {
                status { isBadRequest() }
                content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.errors") { doesNotExist() }
            }
        }

        @Test
        fun `should refuse an item already on the menu with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            givenAnItem(eventId, organizer, item(name = "Cola 33 cl"))

            addAMenuItem(eventId, item(name = "cola 33 cl"), organizer).andExpectNameAlreadyTaken()
        }

        @Test
        fun `should refuse to add an item when another organizer changed the menu meanwhile`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            givenAnotherOrganizerAddsACrepeMeanwhile()

            addAMenuItem(eventId, item(), organizer).andExpectEventChangedMeanwhile()
        }

        @Test
        fun `should refuse to add an item to an unknown event`() {
            addAMenuItem(UNKNOWN_ID, item(), logInAsOrganizer()).andExpectUnknownEvent()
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

            reviseAMenuItem(eventId, itemId, item(priceCents = 0), organizer).andExpectMenuItemRefused("INVALID_PRICE")
        }

        @Test
        fun `should refuse a revision to a name already on the menu with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            givenAnItem(eventId, organizer, item(name = "Cola 33 cl"))
            val lemonadeId = givenAnItem(eventId, organizer, item(name = "Lemonade 25 cl"))

            reviseAMenuItem(eventId, lemonadeId, item(name = "Cola 33 cl"), organizer)
                .andExpectNameAlreadyTaken()
        }

        @Test
        fun `should refuse a revision when another organizer changed the menu meanwhile`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(eventId, organizer)
            givenAnotherOrganizerAddsACrepeMeanwhile()

            reviseAMenuItem(eventId, itemId, item(priceCents = 250), organizer).andExpectEventChangedMeanwhile()
        }

        @Test
        fun `should refuse to revise an unknown item with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            reviseAMenuItem(eventId, UNKNOWN_ID, item(), organizer).andExpectUnknownMenuItem()
        }

        @Test
        fun `should refuse to revise an item of an unknown event with its error code`() {
            reviseAMenuItem(UNKNOWN_ID, UNKNOWN_ID, item(), logInAsOrganizer()).andExpectUnknownEvent()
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
        fun `should refuse a removal when another organizer changed the menu meanwhile`() {
            // Given
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(eventId, organizer)
            givenAnotherOrganizerAddsACrepeMeanwhile()

            // When / Then
            removeAMenuItem(eventId, itemId, organizer).andExpectEventChangedMeanwhile()
            menuOf(eventId, organizer).andExpect {
                jsonPath("$.menu.length()") { value(2) }
                jsonPath("$.menu[0].id") { value(itemId) }
                jsonPath("$.menu[1].name") { value("Crêpe") }
            }
        }

        @Test
        fun `should refuse to remove an unknown item with its error code`() {
            val organizer = logInAsOrganizer()
            val eventId = givenAnEventInPreparation(organizer)

            removeAMenuItem(eventId, UNKNOWN_ID, organizer).andExpectUnknownMenuItem()
        }

        @Test
        fun `should refuse to remove an item of an unknown event with its error code`() {
            removeAMenuItem(UNKNOWN_ID, UNKNOWN_ID, logInAsOrganizer()).andExpectUnknownEvent()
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
