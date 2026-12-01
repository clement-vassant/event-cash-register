package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.preparation.MenuItemRequestFixtures.addLemonade
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.error.MenuNoLongerRevisable
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairClosed
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairOpen
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.shouldBeLeft
import com.massbath.eventcashregister.testing.shouldBeRight
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.util.UUID

class RemoveAMenuItemTest {
    private val events = InMemoryEventRepository()
    private val removeAMenuItem = RemoveAMenuItem(events)

    private val coffeeId = MenuItemId.generate()
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private fun givenAnEventInPreparation(menu: Menu): EventInPreparation = villageFairInPreparation(menu = menu).also(events::save)

    private fun menuOf(eventId: EventId): Menu {
        val event = events.findBy(eventId)
        assertThat(event).isInstanceOf(EventInPreparation::class.java)
        return (event as EventInPreparation).menu
    }

    @Test
    fun `should remove an item while in preparation`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe))

        // When
        val result = removeAMenuItem(event.id.value, lemonadeId.value)

        // Then
        result.shouldBeRight()
        assertThat(menuOf(event.id)).isEqualTo(menuOf(coffeeId to coffee, crepeId to crepe))
        assertThat(menuOf(event.id).items.keys).containsExactly(coffeeId, crepeId)
    }

    @Test
    fun `should leave an empty menu once its last item is removed`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        removeAMenuItem(event.id.value, lemonadeId.value).shouldBeRight()

        assertThat(menuOf(event.id).isEmpty()).isTrue()
    }

    @Test
    fun `should accept the name of a removed item again`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))
        removeAMenuItem(event.id.value, lemonadeId.value).shouldBeRight()

        // When
        val newLemonadeId = AddAMenuItem(events)(addLemonade(event.id, name = "Lemonade 25 cl")).shouldBeRight()

        // Then
        assertThat(menuOf(event.id).items.keys).containsExactly(newLemonadeId)
    }

    @Test
    fun `should refuse to remove an unknown item`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        val result = removeAMenuItem(event.id.value, UUID.randomUUID())

        result shouldBeLeft MenuItemNotFound
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to remove an item once the bar is open`() {
        val event = villageFairOpen(menu = menuOf(lemonadeId to lemonade)).also(events::save)

        val result = removeAMenuItem(event.id.value, lemonadeId.value)

        result shouldBeLeft MenuNoLongerRevisable
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to remove an item once the bar is closed`() {
        val event = villageFairClosed(menu = menuOf(lemonadeId to lemonade)).also(events::save)

        val result = removeAMenuItem(event.id.value, lemonadeId.value)

        result shouldBeLeft MenuNoLongerRevisable
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to remove an item of an unknown event`() {
        val result = removeAMenuItem(UUID.fromString("00000000-0000-0000-0000-000000000000"), lemonadeId.value)

        result shouldBeLeft EventNotFound
        assertThat(events.all()).isEmpty()
    }
}
