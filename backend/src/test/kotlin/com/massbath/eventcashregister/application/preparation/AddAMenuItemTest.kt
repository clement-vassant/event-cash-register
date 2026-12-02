package com.massbath.eventcashregister.application.preparation

import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.application.preparation.MenuItemRequestFixtures.addLemonade
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import com.massbath.eventcashregister.domain.error.MenuNoLongerRevisable
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairClosed
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairOpen
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.cola
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addMenuItem
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.shouldBeLeft
import com.massbath.eventcashregister.testing.shouldBeRight
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.entry
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.text.Normalizer
import java.util.UUID

class AddAMenuItemTest {
    private val events = InMemoryEventRepository()
    private val addAMenuItem = AddAMenuItem(events)

    private val colaId = MenuItemId.generate()

    private fun givenAnEventInPreparation(menu: Menu = Menu.empty()): EventInPreparation =
        villageFairInPreparation(menu = menu).also(events::save)

    private fun menuOf(eventId: EventId): Menu {
        val event = events.findBy(eventId)
        assertThat(event).isInstanceOf(EventInPreparation::class.java)
        return (event as EventInPreparation).menu
    }

    @Test
    fun `should add an item to the menu`() {
        // Given
        val event = givenAnEventInPreparation()

        // When
        val itemId = addAMenuItem(addLemonade(event.id, "Lemonade 25 cl", Category.DRINK, 200, servedInCup = true)).shouldBeRight()

        // Then an event in preparation has no sold out item: the added item is on sale
        assertThat(menuOf(event.id).items)
            .containsExactly(entry(itemId, menuItem("Lemonade 25 cl", Category.DRINK, priceCents = 200, servedInCup = true)))
    }

    @Test
    fun `should give each added item its own id`() {
        val event = givenAnEventInPreparation()

        val lemonadeId = addAMenuItem(addLemonade(event.id)).shouldBeRight()
        val crepeId = addAMenuItem(addLemonade(event.id, "Crêpe", Category.FOOD, 300, servedInCup = false)).shouldBeRight()

        assertThat(lemonadeId).isNotEqualTo(crepeId)
        assertThat(menuOf(event.id).items.keys).containsExactly(lemonadeId, crepeId)
    }

    @Test
    fun `should add an item after the items already on the menu`() {
        val coffeeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = givenAnEventInPreparation(menuOf(coffeeId to coffee, crepeId to crepe))

        val lemonadeId = addAMenuItem(addLemonade(event.id)).shouldBeRight()

        assertThat(menuOf(event.id).items.keys).containsExactly(coffeeId, crepeId, lemonadeId)
    }

    @Test
    fun `should report an empty name and an invalid price at once`() {
        val event = givenAnEventInPreparation()

        val result = addAMenuItem(addLemonade(event.id, name = "", priceCents = 0))

        result shouldBeLeft nonEmptyListOf(EmptyMenuItemName, InvalidPrice)
        assertThat(menuOf(event.id).isEmpty()).isTrue()
    }

    @Nested
    inner class PriceRules {
        @ParameterizedTest
        @ValueSource(longs = [0, -1])
        fun `should refuse an item priced at zero`(priceCents: Long) {
            val event = givenAnEventInPreparation()

            val result = addAMenuItem(addLemonade(event.id, priceCents = priceCents))

            result shouldBeLeft nonEmptyListOf(InvalidPrice)
            assertThat(menuOf(event.id).isEmpty()).isTrue()
        }

        @Test
        fun `should accept an item priced at one cent`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(addLemonade(event.id, priceCents = 1)).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]).isEqualTo(menuItem("Lemonade 25 cl", priceCents = 1, servedInCup = true))
        }
    }

    @Nested
    inner class NameRules {
        @ParameterizedTest
        @ValueSource(strings = ["", "   "])
        fun `should refuse an item without a name`(name: String) {
            val event = givenAnEventInPreparation()

            val result = addAMenuItem(addLemonade(event.id, name = name))

            result shouldBeLeft nonEmptyListOf(EmptyMenuItemName)
            assertThat(menuOf(event.id).isEmpty()).isTrue()
        }

        @Test
        fun `should refuse an item name longer than 40 characters`() {
            val event = givenAnEventInPreparation()

            val result = addAMenuItem(addLemonade(event.id, name = "A".repeat(41)))

            result shouldBeLeft nonEmptyListOf(MenuItemNameTooLong)
            assertThat(menuOf(event.id).isEmpty()).isTrue()
        }

        @Test
        fun `should accept an item name of exactly 40 characters`() {
            val event = givenAnEventInPreparation()
            val name = "A".repeat(40)

            val itemId = addAMenuItem(addLemonade(event.id, name = name)).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]?.name?.value).isEqualTo(name)
        }

        @Test
        fun `should count the item name length in characters rather than in UTF-16 units`() {
            val event = givenAnEventInPreparation()
            val fortyBeerMugs = "🍺".repeat(40)

            val itemId = addAMenuItem(addLemonade(event.id, name = fortyBeerMugs)).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]?.name?.value).isEqualTo(fortyBeerMugs)
        }

        @Test
        fun `should trim spaces around the item name`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(addLemonade(event.id, name = "  Lemonade 25 cl  ")).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]?.name?.value).isEqualTo("Lemonade 25 cl")
        }

        @Test
        fun `should reduce a run of spaces inside the item name to a single space`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(addLemonade(event.id, name = "Lemonade   25  cl")).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]?.name?.value).isEqualTo("Lemonade 25 cl")
        }

        @Test
        fun `should keep the case of the item name as typed`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(addLemonade(event.id, name = "IPA craft beer")).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]?.name?.value).isEqualTo("IPA craft beer")
        }

        @Test
        fun `should store the item name in its composed Unicode form`() {
            val event = givenAnEventInPreparation()
            val decomposed = Normalizer.normalize("Crêpe", Normalizer.Form.NFD)

            val itemId = addAMenuItem(addLemonade(event.id, name = decomposed)).shouldBeRight()

            assertThat(menuOf(event.id).items[itemId]?.name?.value).isEqualTo(Normalizer.normalize("Crêpe", Normalizer.Form.NFC))
        }
    }

    @Nested
    inner class NameUniqueness {
        @Test
        fun `should refuse an item already on the menu`() {
            // Given
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            // When
            val result = addAMenuItem(addLemonade(event.id, name = "Cola 33 cl"))

            // Then
            result shouldBeLeft nonEmptyListOf(MenuItemNameAlreadyTaken)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse an item whose name differs only by case`() {
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            val result = addAMenuItem(addLemonade(event.id, name = "cola 33 CL"))

            result shouldBeLeft nonEmptyListOf(MenuItemNameAlreadyTaken)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse an item whose name differs only by spaces`() {
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            val result = addAMenuItem(addLemonade(event.id, name = " Cola  33 cl "))

            result shouldBeLeft nonEmptyListOf(MenuItemNameAlreadyTaken)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should treat a name typed in two Unicode forms as the same item`() {
            // Given
            val crepeId = MenuItemId.generate()
            val composedCrepe = menuItem(Normalizer.normalize("Crêpe", Normalizer.Form.NFC), Category.FOOD, 300)
            val event = givenAnEventInPreparation(menuOf(crepeId to composedCrepe))

            // When
            val result = addAMenuItem(addLemonade(event.id, name = Normalizer.normalize("Crêpe", Normalizer.Form.NFD)))

            // Then
            result shouldBeLeft nonEmptyListOf(MenuItemNameAlreadyTaken)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should accept a name that differs only by its accents`() {
            val crepeId = MenuItemId.generate()
            val event = givenAnEventInPreparation(menuOf(crepeId to crepe))

            val crepeWithoutAccentId = addAMenuItem(addLemonade(event.id, name = "Crepe")).shouldBeRight()

            assertThat(menuOf(event.id).items.keys).containsExactly(crepeId, crepeWithoutAccentId)
        }

        @Test
        fun `should check the input before the names already on the menu`() {
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            val result = addAMenuItem(addLemonade(event.id, name = "Cola 33 cl", priceCents = 0))

            result shouldBeLeft nonEmptyListOf(InvalidPrice)
        }
    }

    @Nested
    inner class EventStates {
        @Test
        fun `should refuse to add an item once the bar is open`() {
            val event = villageFairOpen(menu = menuOf(colaId to cola)).also(events::save)

            val result = addAMenuItem(addLemonade(event.id))

            result shouldBeLeft nonEmptyListOf(MenuNoLongerRevisable)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse to add an item once the bar is closed`() {
            val event = villageFairClosed(menu = menuOf(colaId to cola)).also(events::save)

            val result = addAMenuItem(addLemonade(event.id))

            result shouldBeLeft nonEmptyListOf(MenuNoLongerRevisable)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse to add an item to an unknown event`() {
            val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

            val result = addAMenuItem(addLemonade(unknownEventId))

            result shouldBeLeft nonEmptyListOf(EventNotFound)
            assertThat(events.all()).isEmpty()
        }
    }

    @Test
    fun `should refuse an item when another organizer changed the menu meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this change
        val event = givenAnEventInPreparation()
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> read.addMenuItem(crepeId, crepe).getOrNull()!! }

        // When
        val result = AddAMenuItem(changedMeanwhile)(addLemonade(event.id))

        // Then the change of the other organizer is kept, and this one is refused
        result shouldBeLeft nonEmptyListOf(EventChangedMeanwhile)
        assertThat(menuOf(event.id).items.keys).containsExactly(crepeId)
    }
}
