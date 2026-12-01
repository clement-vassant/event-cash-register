package com.massbath.eventcashregister.application.preparation

import arrow.core.nonEmptyListOf
import com.massbath.eventcashregister.application.preparation.MenuItemRequestFixtures.reviseIntoLemonade
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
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
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.shouldBeLeft
import com.massbath.eventcashregister.testing.shouldBeRight
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.entry
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.util.UUID

class ReviseAMenuItemTest {
    private val events = InMemoryEventRepository()
    private val reviseAMenuItem = ReviseAMenuItem(events)

    private val coffeeId = MenuItemId.generate()
    private val colaId = MenuItemId.generate()
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private fun givenAnEventInPreparation(menu: Menu): EventInPreparation = villageFairInPreparation(menu = menu).also(events::save)

    private fun menuOf(eventId: EventId): Menu {
        val event = events.findBy(eventId)
        assertThat(event).isInstanceOf(EventInPreparation::class.java)
        return (event as EventInPreparation).menu
    }

    @Test
    fun `should revise an item while in preparation`() {
        // Given
        val typo = menuItem("Lemonade 25cl", Category.DRINK, priceCents = 200, servedInCup = true)
        val event = givenAnEventInPreparation(menuOf(lemonadeId to typo))

        // When
        val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 25 cl", priceCents = 250))

        // Then
        result.shouldBeRight()
        assertThat(menuOf(event.id).items)
            .containsExactly(entry(lemonadeId, menuItem("Lemonade 25 cl", Category.DRINK, priceCents = 250, servedInCup = true)))
    }

    @Test
    fun `should revise the category and the cup of an item`() {
        val event = givenAnEventInPreparation(menuOf(crepeId to crepe))

        reviseAMenuItem(
            reviseIntoLemonade(event.id, crepeId, name = "Crêpe", category = Category.DRINK, priceCents = 300, servedInCup = true),
        ).shouldBeRight()

        assertThat(menuOf(event.id).items[crepeId])
            .isEqualTo(menuItem("Crêpe", Category.DRINK, priceCents = 300, servedInCup = true))
    }

    @Test
    fun `should keep the place of a revised item on the menu`() {
        val event = givenAnEventInPreparation(menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe))

        reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 33 cl", priceCents = 300)).shouldBeRight()

        assertThat(menuOf(event.id).items.keys).containsExactly(coffeeId, lemonadeId, crepeId)
    }

    @Test
    fun `should let an item keep its own name when revised`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 25 cl", priceCents = 250)).shouldBeRight()

        assertThat(menuOf(event.id).items[lemonadeId]).isEqualTo(menuItem("Lemonade 25 cl", priceCents = 250, servedInCup = true))
    }

    @Test
    fun `should let an item change only the case of its name`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "LEMONADE 25 cl", priceCents = 200)).shouldBeRight()

        assertThat(menuOf(event.id).items[lemonadeId]).isEqualTo(menuItem("LEMONADE 25 cl", priceCents = 200, servedInCup = true))
    }

    @Test
    fun `should normalise the revised name like an added one`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "  Lemonade   33 cl ")).shouldBeRight()

        assertThat(menuOf(event.id).items[lemonadeId]?.name?.value).isEqualTo("Lemonade 33 cl")
    }

    @Test
    fun `should refuse a revision to a name already on the menu`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(colaId to cola, lemonadeId to lemonade))

        // When
        val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "cola 33 cl  "))

        // Then
        result shouldBeLeft nonEmptyListOf(MenuItemNameAlreadyTaken)
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Nested
    inner class InputRules {
        @ParameterizedTest
        @ValueSource(longs = [0, -1])
        fun `should refuse a revision priced at zero`(priceCents: Long) {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, priceCents = priceCents))

            result shouldBeLeft nonEmptyListOf(InvalidPrice)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse a revision without a name`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "  "))

            result shouldBeLeft nonEmptyListOf(EmptyMenuItemName)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse a revised name longer than 40 characters`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "A".repeat(41)))

            result shouldBeLeft nonEmptyListOf(MenuItemNameTooLong)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should report an empty name and an invalid price of a revision at once`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, name = "", priceCents = 0))

            result shouldBeLeft nonEmptyListOf(EmptyMenuItemName, InvalidPrice)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }
    }

    @Nested
    inner class UnknownItemOrEvent {
        @Test
        fun `should refuse to revise an unknown item`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val result = reviseAMenuItem(reviseIntoLemonade(event.id, MenuItemId.generate()))

            result shouldBeLeft nonEmptyListOf(MenuItemNotFound)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse to revise an item of an unknown event`() {
            val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

            val result = reviseAMenuItem(reviseIntoLemonade(unknownEventId, lemonadeId))

            result shouldBeLeft nonEmptyListOf(EventNotFound)
            assertThat(events.all()).isEmpty()
        }
    }

    @Nested
    inner class EventStates {
        @Test
        fun `should lock prices once the bar is open`() {
            // Given
            val event = villageFairOpen(menu = menuOf(lemonadeId to lemonade)).also(events::save)

            // When
            val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, priceCents = 250))

            // Then
            result shouldBeLeft nonEmptyListOf(MenuNoLongerRevisable)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }

        @Test
        fun `should refuse any menu change once the bar is closed`() {
            // Given
            val event = villageFairClosed(menu = menuOf(lemonadeId to lemonade)).also(events::save)

            // When
            val result = reviseAMenuItem(reviseIntoLemonade(event.id, lemonadeId, priceCents = 250))

            // Then
            result shouldBeLeft nonEmptyListOf(MenuNoLongerRevisable)
            assertThat(events.findBy(event.id)).isEqualTo(event)
        }
    }
}
