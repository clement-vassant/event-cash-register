package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import org.hamcrest.Matchers.matchesPattern
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.springframework.http.MediaType
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put

private const val UNKNOWN_ID = "00000000-0000-0000-0000-000000000000"

class MenuIntegrationTest : IntegrationTest() {
    private val villageFair =
        """{"name": "Village fair", "date": "2027-06-14", "cashFloatCents": 15000, "volunteerAccessCode": "4821"}"""

    private fun item(
        name: String = "Lemonade 25 cl",
        category: String = "DRINK",
        priceCents: Long = 200,
    ) = """{"name": "$name", "category": "$category", "priceCents": $priceCents}"""

    private fun idOf(response: ResultActionsDsl): String = response.body().get("id").asString()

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

    private fun showTheEvent(
        event: Link,
        organizer: String,
    ): ResultActionsDsl = follow(event, organizer)

    private fun addAMenuItemLinkOf(
        event: Link,
        organizer: String,
    ): Link = showTheEvent(event, organizer).body().link("addAMenuItem")

    private fun menuItemLinkOf(
        event: Link,
        itemId: String,
        relation: String,
        organizer: String,
    ): Link =
        showTheEvent(event, organizer)
            .body()
            .menuItem(itemId)
            .link(relation)

    private fun addAMenuItem(
        event: Link,
        body: String,
        organizer: String,
    ): ResultActionsDsl = follow(addAMenuItemLinkOf(event, organizer), organizer, body)

    private fun givenAnItem(
        event: Link,
        organizer: String,
        body: String = item(),
    ): String = idOf(addAMenuItem(event, body, organizer).andExpect { status { isCreated() } })

    private fun reviseAMenuItem(
        event: Link,
        itemId: String,
        body: String,
        organizer: String,
    ): ResultActionsDsl = follow(menuItemLinkOf(event, itemId, "reviseAMenuItem", organizer), organizer, body)

    private fun removeAMenuItem(
        event: Link,
        itemId: String,
        organizer: String,
    ): ResultActionsDsl = follow(menuItemLinkOf(event, itemId, "removeAMenuItem", organizer), organizer)

    // An unknown event gives no link to follow: these refusals are reached by building the URL.
    private fun menuItemsOfAnUnknownEvent(): String = "/api/events/$UNKNOWN_ID/menu/items"

    private fun anItemOfAnUnknownEvent(): String = "/api/events/$UNKNOWN_ID/menu/items/$UNKNOWN_ID"

    private fun postAnItemTo(
        url: String,
        organizer: String? = null,
    ): ResultActionsDsl =
        mockMvc.post(url) {
            organizer?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = item()
        }

    private fun putAnItemAt(
        url: String,
        organizer: String? = null,
    ): ResultActionsDsl =
        mockMvc.put(url) {
            organizer?.let { with(bearer(it)) }
            contentType = MediaType.APPLICATION_JSON
            content = item()
        }

    private fun deleteAnItemAt(
        url: String,
        organizer: String? = null,
    ): ResultActionsDsl = mockMvc.delete(url) { organizer?.let { with(bearer(it)) } }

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

    private fun ResultActionsDsl.andExpectInvalidPrice() =
        andExpectProblem(400, "Invalid price", "The price of a menu item must be above zero.", "INVALID_PRICE")

    private fun ResultActionsDsl.andExpectNameAlreadyTaken() =
        andExpectProblem(
            409,
            "Menu item name already taken",
            "Another item of the menu already has this name.",
            "MENU_ITEM_NAME_ALREADY_TAKEN",
        )

    private fun ResultActionsDsl.andExpectUnknownEvent() =
        andExpectProblem(404, "Event not found", "No event has the id $UNKNOWN_ID.", "EVENT_NOT_FOUND")

    private fun ResultActionsDsl.andExpectUnknownMenuItem(itemId: String) =
        andExpectProblem(404, "Menu item not found", "The menu has no item with the id $itemId.", "MENU_ITEM_NOT_FOUND")

    private fun ResultActionsDsl.andExpectEventChangedMeanwhile() =
        andExpectProblem(
            409,
            "Event changed meanwhile",
            "Another change of the event was saved after it was read: read it again, then retry.",
            "EVENT_CHANGED_MEANWHILE",
        )

    private fun givenAnotherOrganizerAddsACrepeMeanwhile() =
        anotherOrganizer.changeTheEventAfterTheNextRead { read ->
            (read as EventInPreparation).addAMenuItem(MenuItemId.generate(), crepe)
        }

    @Nested
    inner class AddAMenuItemEndpoint {
        @Test
        fun `should add an item to the menu and return its id`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            addAMenuItem(event, item(), organizer).andExpect {
                status { isCreated() }
                jsonPath("$.id") { value(matchesPattern("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")) }
                jsonPath("$.length()") { value(1) }
                header { string("Location", matchesPattern("${event.href}/menu/items/[0-9a-f-]{36}")) }
            }
        }

        @Test
        fun `should show the added item on the event page`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            // When
            val itemId = givenAnItem(event, organizer, item("Lemonade 25 cl", "DRINK", 200))

            // Then
            showTheEvent(event, organizer).andExpect {
                status { isOk() }
                content {
                    json(
                        """
                        {"menu": [
                          {"id": "$itemId", "name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 200}
                        ]}
                        """,
                        JsonCompareMode.LENIENT,
                    )
                }
                jsonPath("$.menu.length()") { value(1) }
            }
        }

        @Test
        fun `should refuse an item priced at zero with its error code`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            addAMenuItem(event, item(priceCents = 0), organizer).andExpectInvalidPrice()
        }

        @Test
        fun `should refuse an item without a name with its error code`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            addAMenuItem(event, item(name = "   "), organizer)
                .andExpectProblem(400, "Empty menu item name", "The name of a menu item cannot be empty.", "EMPTY_MENU_ITEM_NAME")
        }

        @Test
        fun `should refuse an item name longer than 40 characters with its error code`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            addAMenuItem(event, item(name = "A".repeat(41)), organizer).andExpectProblem(
                400,
                "Menu item name too long",
                "The name of a menu item cannot be longer than 40 characters.",
                "MENU_ITEM_NAME_TOO_LONG",
            )
        }

        @Test
        fun `should return every error code at once`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            addAMenuItem(event, item(name = "", priceCents = 0), organizer)
                .andExpectProblem(400, "Request rejected", "Every listed error must be fixed.", "EMPTY_MENU_ITEM_NAME", "INVALID_PRICE")
        }

        @Test
        fun `should refuse an unknown category`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)

            addAMenuItem(event, item(category = "DESSERT"), organizer).andExpect {
                status { isBadRequest() }
                content { contentType(MediaType.APPLICATION_PROBLEM_JSON) }
                jsonPath("$.errors") { doesNotExist() }
            }
        }

        @Test
        fun `should refuse an item already on the menu with its error code`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            givenAnItem(event, organizer, item(name = "Cola 33 cl"))

            addAMenuItem(event, item(name = "cola 33 cl"), organizer).andExpectNameAlreadyTaken()
        }

        @Test
        fun `should refuse to add an item when another organizer changed the menu meanwhile`() {
            // Given the organizer has read the event page, then another organizer adds a crêpe
            val organizer = logInAsOrganizer()
            val addAMenuItem = addAMenuItemLinkOf(givenAnEventInPreparation(organizer), organizer)
            givenAnotherOrganizerAddsACrepeMeanwhile()

            // When / Then
            follow(addAMenuItem, organizer, item()).andExpectEventChangedMeanwhile()
        }

        @Test
        fun `should refuse to add an item to an unknown event`() {
            postAnItemTo(menuItemsOfAnUnknownEvent(), logInAsOrganizer()).andExpectUnknownEvent()
        }

        @Test
        fun `should refuse to add an item without an organizer session`() {
            postAnItemTo(menuItemsOfAnUnknownEvent()).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class ReviseAMenuItemEndpoint {
        @Test
        fun `should revise an item and show it under the same id`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer, item(name = "Lemonade 25cl", priceCents = 200))

            // When
            reviseAMenuItem(event, itemId, item(name = "Lemonade 25 cl", priceCents = 250), organizer)
                .andExpect { status { isNoContent() } }

            // Then
            showTheEvent(event, organizer).andExpect {
                content {
                    json(
                        """
                        {"menu": [
                          {"id": "$itemId", "name": "Lemonade 25 cl", "category": "DRINK", "priceCents": 250}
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
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)

            reviseAMenuItem(event, itemId, item(priceCents = 0), organizer).andExpectInvalidPrice()
        }

        @Test
        fun `should refuse a revision to a name already on the menu with its error code`() {
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            givenAnItem(event, organizer, item(name = "Cola 33 cl"))
            val lemonadeId = givenAnItem(event, organizer, item(name = "Lemonade 25 cl"))

            reviseAMenuItem(event, lemonadeId, item(name = "Cola 33 cl"), organizer)
                .andExpectNameAlreadyTaken()
        }

        @Test
        fun `should refuse a revision when another organizer changed the menu meanwhile`() {
            // Given the organizer has read the event page, then another organizer adds a crêpe
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)
            val reviseAMenuItem = menuItemLinkOf(event, itemId, "reviseAMenuItem", organizer)
            givenAnotherOrganizerAddsACrepeMeanwhile()

            // When / Then
            follow(reviseAMenuItem, organizer, item(priceCents = 250)).andExpectEventChangedMeanwhile()
        }

        @Test
        fun `should refuse to revise an item removed meanwhile with its error code`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)
            val reviseAMenuItem = menuItemLinkOf(event, itemId, "reviseAMenuItem", organizer)
            removeAMenuItem(event, itemId, organizer).andExpect { status { isNoContent() } }

            // When / Then
            follow(reviseAMenuItem, organizer, item()).andExpectUnknownMenuItem(itemId)
        }

        @Test
        fun `should refuse to revise an item of an unknown event with its error code`() {
            putAnItemAt(anItemOfAnUnknownEvent(), logInAsOrganizer()).andExpectUnknownEvent()
        }

        @Test
        fun `should refuse to revise an item without an organizer session`() {
            putAnItemAt(anItemOfAnUnknownEvent()).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class RemoveAMenuItemEndpoint {
        @Test
        fun `should remove an item from the menu`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)

            // When
            removeAMenuItem(event, itemId, organizer).andExpect { status { isNoContent() } }

            // Then
            showTheEvent(event, organizer).andExpect { jsonPath("$.menu.length()") { value(0) } }
        }

        @Test
        fun `should refuse a removal when another organizer changed the menu meanwhile`() {
            // Given the organizer has read the event page, then another organizer adds a crêpe
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)
            val removeAMenuItem = menuItemLinkOf(event, itemId, "removeAMenuItem", organizer)
            givenAnotherOrganizerAddsACrepeMeanwhile()

            // When / Then
            follow(removeAMenuItem, organizer).andExpectEventChangedMeanwhile()
            showTheEvent(event, organizer).andExpect {
                jsonPath("$.menu.length()") { value(2) }
                jsonPath("$.menu[0].id") { value(itemId) }
                jsonPath("$.menu[1].name") { value("Crêpe") }
            }
        }

        @Test
        fun `should refuse to remove an item already removed with its error code`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)
            val removeAMenuItem = menuItemLinkOf(event, itemId, "removeAMenuItem", organizer)
            follow(removeAMenuItem, organizer).andExpect { status { isNoContent() } }

            // When / Then
            follow(removeAMenuItem, organizer).andExpectUnknownMenuItem(itemId)
        }

        @Test
        fun `should refuse to remove an item of an unknown event with its error code`() {
            deleteAnItemAt(anItemOfAnUnknownEvent(), logInAsOrganizer()).andExpectUnknownEvent()
        }

        @Test
        fun `should refuse to remove an item without an organizer session`() {
            deleteAnItemAt(anItemOfAnUnknownEvent()).andExpect { status { isUnauthorized() } }
        }
    }

    @Nested
    inner class ShowTheMenu {
        @Test
        fun `should show the menu in order of addition`() {
            // Given
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val crepeId = givenAnItem(event, organizer, item("Crêpe", "FOOD", 300))
            val coffeeId = givenAnItem(event, organizer, item("Coffee", "DRINK", 150))
            val lemonadeId = givenAnItem(event, organizer, item("Lemonade 25 cl", "DRINK", 200))

            // When / Then
            showTheEvent(event, organizer).andExpect {
                jsonPath("$.menu.length()") { value(3) }
                jsonPath("$.menu[0].id") { value(crepeId) }
                jsonPath("$.menu[1].id") { value(coffeeId) }
                jsonPath("$.menu[2].id") { value(lemonadeId) }
            }
        }
    }

    @Nested
    inner class OnceTheStandIsOpen {
        private fun ResultActionsDsl.andExpectEventNotInPreparation() =
            andExpectProblem(409, "Event not in preparation", "The event is no longer in preparation.", "EVENT_NOT_IN_PREPARATION")

        /** Opens the stand of the event, as from another tab once the page below was read. */
        private fun openTheStand(
            event: Link,
            organizer: String,
        ) = follow(showTheEvent(event, organizer).body().link("openTheStand"), organizer).andExpect { status { isNoContent() } }

        @Test
        fun `should refuse to add an item once the stand is open with its error code`() {
            // Given the organizer read the event page, then opened the stand from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            givenAnItem(event, organizer)
            val addAMenuItem = addAMenuItemLinkOf(event, organizer)
            openTheStand(event, organizer)

            // When / Then
            follow(addAMenuItem, organizer, item("Crêpe", "FOOD", 300)).andExpectEventNotInPreparation()
            showTheEvent(event, organizer).andExpect { jsonPath("$.menu.length()") { value(1) } }
        }

        @Test
        fun `should refuse to revise an item once the stand is open with its error code`() {
            // Given the organizer read the event page, then opened the stand from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)
            val reviseAMenuItem = menuItemLinkOf(event, itemId, "reviseAMenuItem", organizer)
            openTheStand(event, organizer)

            // When / Then
            follow(reviseAMenuItem, organizer, item(priceCents = 250)).andExpectEventNotInPreparation()
            showTheEvent(event, organizer).andExpect { jsonPath("$.menu[0].priceCents") { value(200) } }
        }

        @Test
        fun `should refuse to remove an item once the stand is open with its error code`() {
            // Given the organizer read the event page, then opened the stand from another tab
            val organizer = logInAsOrganizer()
            val event = givenAnEventInPreparation(organizer)
            val itemId = givenAnItem(event, organizer)
            val removeAMenuItem = menuItemLinkOf(event, itemId, "removeAMenuItem", organizer)
            openTheStand(event, organizer)

            // When / Then
            follow(removeAMenuItem, organizer).andExpectEventNotInPreparation()
            showTheEvent(event, organizer).andExpect { jsonPath("$.menu[0].id") { value(itemId) } }
        }
    }

    @Nested
    inner class EventOfAnotherAssociation {
        private fun ResultActionsDsl.andExpectNoSuchEvent(event: Link) =
            andExpectProblem(404, "Event not found", "No event has the id ${event.href.substringAfterLast('/')}.", "EVENT_NOT_FOUND")

        @Test
        fun `should refuse to add an item to an event of another association as an unknown event`() {
            // Given the links of an event of another association
            val theirOrganizer = logInAsAnotherAssociation()
            val theirEvent = givenAnEventInPreparation(theirOrganizer)
            val addAMenuItem = addAMenuItemLinkOf(theirEvent, theirOrganizer)

            // When / Then
            follow(addAMenuItem, logInAsOrganizer(), item()).andExpectNoSuchEvent(theirEvent)
            showTheEvent(theirEvent, theirOrganizer).andExpect { jsonPath("$.menu.length()") { value(0) } }
        }

        @Test
        fun `should refuse to revise an item of an event of another association as an unknown event`() {
            // Given the links of an item of another association
            val theirOrganizer = logInAsAnotherAssociation()
            val theirEvent = givenAnEventInPreparation(theirOrganizer)
            val itemId = givenAnItem(theirEvent, theirOrganizer, item("Lemonade 25 cl", "DRINK", 200))
            val reviseAMenuItem = menuItemLinkOf(theirEvent, itemId, "reviseAMenuItem", theirOrganizer)

            // When / Then
            follow(reviseAMenuItem, logInAsOrganizer(), item("Lemonade 25 cl", "DRINK", 300)).andExpectNoSuchEvent(theirEvent)
            showTheEvent(theirEvent, theirOrganizer).andExpect { jsonPath("$.menu[0].priceCents") { value(200) } }
        }

        @Test
        fun `should refuse to remove an item of an event of another association as an unknown event`() {
            // Given the links of an item of another association
            val theirOrganizer = logInAsAnotherAssociation()
            val theirEvent = givenAnEventInPreparation(theirOrganizer)
            val itemId = givenAnItem(theirEvent, theirOrganizer)
            val removeAMenuItem = menuItemLinkOf(theirEvent, itemId, "removeAMenuItem", theirOrganizer)

            // When / Then
            follow(removeAMenuItem, logInAsOrganizer()).andExpectNoSuchEvent(theirEvent)
            showTheEvent(theirEvent, theirOrganizer).andExpect { jsonPath("$.menu[0].id") { value(itemId) } }
        }
    }
}
