package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.preparation.MenuItemRequestFixtures.addLemonade
import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.cola
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import com.massbath.eventcashregister.testing.shouldList
import org.assertj.core.api.Assertions.assertThat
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

    @Test
    fun `should add an item to the menu`() {
        // Given
        val event = givenAnEventInPreparation()

        // When
        val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, "Lemonade 25 cl", Category.DRINK, 200))

        // Then
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(itemId))
            .hasMenuItem(itemId)
            .named("Lemonade 25 cl")
            .inCategory(Category.DRINK)
            .pricedAtCents(200)
    }

    @Test
    fun `should give each added item its own id`() {
        val event = givenAnEventInPreparation()

        val lemonadeId = addAMenuItem(ourAssociation, addLemonade(event.id))
        val crepeId = addAMenuItem(ourAssociation, addLemonade(event.id, "Crêpe", Category.FOOD, 300))

        assertThat(lemonadeId).isNotEqualTo(crepeId)
        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
    }

    @Test
    fun `should add an item after the items already on the menu`() {
        val coffeeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = givenAnEventInPreparation(menuOf(coffeeId to coffee, crepeId to crepe))

        val lemonadeId = addAMenuItem(ourAssociation, addLemonade(event.id))

        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(coffeeId, crepeId, lemonadeId))
    }

    @Test
    fun `should report an empty name and an invalid price at once`() {
        val event = givenAnEventInPreparation()

        val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = "", priceCents = 0)) }

        refusal.shouldList(EmptyMenuItemName::class, InvalidPrice::class)
        assertThat(events).hasEventInPreparation(event.id).hasAnEmptyMenu()
    }

    @Nested
    inner class PriceRules {
        @ParameterizedTest
        @ValueSource(longs = [0, -1])
        fun `should refuse an item priced at zero or below`(priceCents: Long) {
            val event = givenAnEventInPreparation()

            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, priceCents = priceCents)) }

            refusal shouldBe InvalidPrice::class
            assertThat(events).hasEventInPreparation(event.id).hasAnEmptyMenu()
        }

        @Test
        fun `should accept an item priced at one cent`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, priceCents = 1))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).pricedAtCents(1)
        }
    }

    @Nested
    inner class NameRules {
        @ParameterizedTest
        @ValueSource(strings = ["", "   "])
        fun `should refuse an item without a name`(name: String) {
            val event = givenAnEventInPreparation()

            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = name)) }

            refusal shouldBe EmptyMenuItemName::class
            assertThat(events).hasEventInPreparation(event.id).hasAnEmptyMenu()
        }

        @Test
        fun `should refuse an item name longer than 40 characters`() {
            val event = givenAnEventInPreparation()

            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = "A".repeat(41))) }

            refusal shouldBe MenuItemNameTooLong::class
            assertThat(events).hasEventInPreparation(event.id).hasAnEmptyMenu()
        }

        @Test
        fun `should accept an item name of exactly 40 characters`() {
            val event = givenAnEventInPreparation()
            val name = "A".repeat(40)

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, name = name))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).named(name)
        }

        @Test
        fun `should count the item name length in characters rather than in UTF-16 units`() {
            val event = givenAnEventInPreparation()
            val fortyBeerMugs = "🍺".repeat(40)

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, name = fortyBeerMugs))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).named(fortyBeerMugs)
        }

        @Test
        fun `should trim spaces around the item name`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, name = "  Lemonade 25 cl  "))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).named("Lemonade 25 cl")
        }

        @Test
        fun `should reduce a run of spaces inside the item name to a single space`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, name = "Lemonade   25  cl"))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).named("Lemonade 25 cl")
        }

        @Test
        fun `should keep the case of the item name as typed`() {
            val event = givenAnEventInPreparation()

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, name = "IPA craft beer"))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).named("IPA craft beer")
        }

        @Test
        fun `should store the item name in its composed Unicode form`() {
            val event = givenAnEventInPreparation()
            val decomposed = Normalizer.normalize("Crêpe", Normalizer.Form.NFD)

            val itemId = addAMenuItem(ourAssociation, addLemonade(event.id, name = decomposed))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItem(itemId).named(Normalizer.normalize("Crêpe", Normalizer.Form.NFC))
        }
    }

    @Nested
    inner class NameUniqueness {
        @Test
        fun `should refuse an item already on the menu`() {
            // Given
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            // When
            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = "Cola 33 cl")) }

            // Then
            refusal shouldBe MenuItemNameAlreadyTaken::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse an item whose name differs only by case`() {
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = "cola 33 CL")) }

            refusal shouldBe MenuItemNameAlreadyTaken::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse an item whose name differs only by spaces`() {
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = " Cola  33 cl ")) }

            refusal shouldBe MenuItemNameAlreadyTaken::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should treat a name typed in two Unicode forms as the same item`() {
            // Given
            val crepeId = MenuItemId.generate()
            val composedCrepe = menuItem(Normalizer.normalize("Crêpe", Normalizer.Form.NFC), Category.FOOD, 300)
            val event = givenAnEventInPreparation(menuOf(crepeId to composedCrepe))

            // When
            val decomposed = Normalizer.normalize("Crêpe", Normalizer.Form.NFD)
            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = decomposed)) }

            // Then
            refusal shouldBe MenuItemNameAlreadyTaken::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should accept a name that differs only by its accents`() {
            val crepeId = MenuItemId.generate()
            val event = givenAnEventInPreparation(menuOf(crepeId to crepe))

            val crepeWithoutAccentId = addAMenuItem(ourAssociation, addLemonade(event.id, name = "Crepe"))

            assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(crepeId, crepeWithoutAccentId))
        }

        @Test
        fun `should check the input before the names already on the menu`() {
            val event = givenAnEventInPreparation(menuOf(colaId to cola))

            val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(event.id, name = "Cola 33 cl", priceCents = 0)) }

            refusal shouldBe InvalidPrice::class
        }
    }

    @Test
    fun `should refuse to add an item to an unknown event`() {
        val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(unknownEventId)) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse an item when another organizer changed the menu meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this change
        val event = givenAnEventInPreparation()
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { AddAMenuItem(changedMeanwhile)(ourAssociation, addLemonade(event.id)) }

        // Then the change of the other organizer is kept, and this one is refused
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(crepeId))
    }

    @Test
    fun `should refuse to add an item to an event of another association as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(association = anotherAssociation).also(events::save)

        // When
        val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(theirEvent.id)) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }

    @Test
    fun `should refuse to add an item once the stand is open and leave the menu as it was`() {
        // Given
        val openEvent = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade)))

        // When
        val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(openEvent.id, "Crêpe", Category.FOOD, 300)) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(openEvent)
    }

    @Test
    fun `should refuse to add an item once the stand is closed and leave the event closed`() {
        // Given
        val closedEvent = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade)))

        // When
        val refusal = refusalOf { addAMenuItem(ourAssociation, addLemonade(closedEvent.id, "Waffle", Category.FOOD, 300)) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(closedEvent).hasClosedEvent(closedEvent.id)
    }
}
