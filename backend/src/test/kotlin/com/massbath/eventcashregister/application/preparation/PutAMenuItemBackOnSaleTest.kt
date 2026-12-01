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

class PutAMenuItemBackOnSaleTest {
    private val events = InMemoryEventRepository()
    private val putAMenuItemBackOnSale = PutAMenuItemBackOnSale(events)

    private val coffeeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val villageFairMenu = menuOf(coffeeId to coffee, crepeId to crepe)

    private fun openEvent(id: EventId): OpenEvent {
        val event = events.findBy(id)
        assertThat(event).isInstanceOf(OpenEvent::class.java)
        return event as OpenEvent
    }

    @Test
    fun `should put a sold out item back on sale`() {
        // Given
        val event = villageFairOpen(menu = villageFairMenu, soldOut = setOf(crepeId)).also(events::save)

        // When
        val result = putAMenuItemBackOnSale(event.id.value, crepeId.value)

        // Then the item is on sale again, at the same price
        result.shouldBeRight()
        assertThat(openEvent(event.id).soldOut).isEmpty()
        assertThat(openEvent(event.id).menu).isEqualTo(villageFairMenu)
    }

    @Test
    fun `should leave the other sold out items sold out`() {
        val event = villageFairOpen(menu = villageFairMenu, soldOut = setOf(coffeeId, crepeId)).also(events::save)

        putAMenuItemBackOnSale(event.id.value, crepeId.value).shouldBeRight()

        assertThat(openEvent(event.id).soldOut).containsExactly(coffeeId)
    }

    @Test
    fun `should leave an item on sale when put back on sale again`() {
        val event = villageFairOpen(menu = villageFairMenu).also(events::save)

        val result = putAMenuItemBackOnSale(event.id.value, crepeId.value)

        result.shouldBeRight()
        assertThat(openEvent(event.id).soldOut).isEmpty()
    }

    @Test
    fun `should refuse to put an unknown item back on sale`() {
        val event = villageFairOpen(menu = villageFairMenu, soldOut = setOf(crepeId)).also(events::save)

        val result = putAMenuItemBackOnSale(event.id.value, UUID.randomUUID())

        result shouldBeLeft MenuItemNotFound
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to put an item back on sale before the bar opens`() {
        val event = villageFairInPreparation(menu = villageFairMenu).also(events::save)

        val result = putAMenuItemBackOnSale(event.id.value, crepeId.value)

        result shouldBeLeft BarNotOpen
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to put an item back on sale once the bar is closed`() {
        val event = villageFairClosed(menu = villageFairMenu).also(events::save)

        val result = putAMenuItemBackOnSale(event.id.value, crepeId.value)

        result shouldBeLeft BarNotOpen
        assertThat(events.findBy(event.id)).isEqualTo(event)
    }

    @Test
    fun `should refuse to put an item back on sale on an unknown event`() {
        val result = putAMenuItemBackOnSale(UUID.fromString("00000000-0000-0000-0000-000000000000"), crepeId.value)

        result shouldBeLeft EventNotFound
        assertThat(events.all()).isEmpty()
    }
}
