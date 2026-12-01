package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.error.BarNotOpen
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairClosed
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairOpen
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.shouldBeLeft
import com.massbath.eventcashregister.testing.shouldBeRight
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.util.UUID

class MarkAMenuItemSoldOutTest {
    private val events = InMemoryEventRepository()
    private val markAMenuItemSoldOut = MarkAMenuItemSoldOut(events)

    private val coffeeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val villageFairMenu = menuOf(coffeeId to coffee, crepeId to crepe)

    private fun openEvent(id: EventId): OpenEvent {
        val event = events.findBy(id)
        assertThat(event).isInstanceOf(OpenEvent::class.java)
        return event as OpenEvent
    }

    @Test
    fun `should hide a sold out item from the till`() {
        // Given
        val event = villageFairOpen(menu = villageFairMenu).also(events::save)

        // When
        val result = markAMenuItemSoldOut(event.id.value, crepeId.value)

        // Then
        result.shouldBeRight()
        assertThat(openEvent(event.id).soldOut).containsExactly(crepeId)
    }

    @Test
    fun `should keep a sold out item on the menu at its price`() {
        val event = villageFairOpen(menu = villageFairMenu).also(events::save)

        markAMenuItemSoldOut(event.id.value, crepeId.value).shouldBeRight()

        assertThat(openEvent(event.id).menu).isEqualTo(villageFairMenu)
    }

    @Test
    fun `should mark several items sold out`() {
        val event = villageFairOpen(menu = villageFairMenu, soldOut = setOf(coffeeId)).also(events::save)

        markAMenuItemSoldOut(event.id.value, crepeId.value).shouldBeRight()

        assertThat(openEvent(event.id).soldOut).containsExactlyInAnyOrder(coffeeId, crepeId)
    }

    @Test
    fun `should keep a sold out item sold out when marked again`() {
        val event = villageFairOpen(menu = villageFairMenu, soldOut = setOf(crepeId)).also(events::save)

        val result = markAMenuItemSoldOut(event.id.value, crepeId.value)

        result.shouldBeRight()
        assertThat(openEvent(event.id).soldOut).containsExactly(crepeId)
    }

    @Test
    fun `should refuse to mark an unknown item sold out`() {
        val event = villageFairOpen(menu = villageFairMenu).also(events::save)

        val result = markAMenuItemSoldOut(event.id.value, UUID.randomUUID())

        result shouldBeLeft MenuItemNotFound
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to mark an item sold out before the bar opens`() {
        val event = villageFairInPreparation(menu = villageFairMenu).also(events::save)

        val result = markAMenuItemSoldOut(event.id.value, crepeId.value)

        result shouldBeLeft BarNotOpen
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to mark an item sold out once the bar is closed`() {
        val event = villageFairClosed(menu = villageFairMenu).also(events::save)

        val result = markAMenuItemSoldOut(event.id.value, crepeId.value)

        result shouldBeLeft BarNotOpen
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to mark an item sold out on an unknown event`() {
        val result = markAMenuItemSoldOut(UUID.fromString("00000000-0000-0000-0000-000000000000"), crepeId.value)

        result shouldBeLeft EventNotFound
        assertThat(events.all()).isEmpty()
    }
}
