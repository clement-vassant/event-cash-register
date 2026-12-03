package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.preparation.MenuItemRequestFixtures.addLemonade
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.shouldBeLeft
import com.massbath.eventcashregister.testing.shouldBeRight
import org.junit.jupiter.api.Test
import java.util.UUID

class RemoveAMenuItemTest {
    private val events = InMemoryEventRepository()
    private val removeAMenuItem = RemoveAMenuItem(events)

    private val coffeeId = MenuItemId.generate()
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private fun givenAnEventInPreparation(menu: Menu): EventInPreparation = villageFairInPreparation(menu = menu).also(events::save)

    @Test
    fun `should remove an item while in preparation`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe))

        // When
        val result = removeAMenuItem(event.id.value, lemonadeId.value)

        // Then
        result.shouldBeRight()
        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(coffeeId, crepeId))
    }

    @Test
    fun `should leave an empty menu once its last item is removed`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        removeAMenuItem(event.id.value, lemonadeId.value).shouldBeRight()

        assertThat(events).hasEventInPreparation(event.id).hasAnEmptyMenu()
    }

    @Test
    fun `should accept the name of a removed item again`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))
        removeAMenuItem(event.id.value, lemonadeId.value).shouldBeRight()

        // When
        val newLemonadeId = AddAMenuItem(events)(addLemonade(event.id, name = "Lemonade 25 cl")).shouldBeRight()

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(newLemonadeId))
    }

    @Test
    fun `should refuse to remove an unknown item`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        val result = removeAMenuItem(event.id.value, UUID.randomUUID())

        result shouldBeLeft MenuItemNotFound
        assertThat(events).hasEventUnchanged(event)
    }

    @Test
    fun `should refuse to remove an item of an unknown event`() {
        val result = removeAMenuItem(UUID.fromString("00000000-0000-0000-0000-000000000000"), lemonadeId.value)

        result shouldBeLeft EventNotFound
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse a removal when another organizer changed the menu meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this removal
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe).getOrNull()!! }

        // When
        val result = RemoveAMenuItem(changedMeanwhile)(event.id.value, lemonadeId.value)

        // Then the change of the other organizer is kept, and the lemonade stays on the menu
        result shouldBeLeft EventChangedMeanwhile
        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
    }
}
