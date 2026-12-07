package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class ShowTheCashRegisterTest {
    private val events = InMemoryEventRepository()
    private val showTheCashRegister = ShowTheCashRegister(events)

    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    // Rule: The cash register shows the name of the event and its menu

    @Test
    fun `should show the name of the event in its cash register`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(name = "Village fair", menu = menuOf(lemonadeId to lemonade)))

        val view = showTheCashRegister(event.id.value)

        assertThat(view).isNamed("Village fair")
    }

    @Test
    fun `should show the menu in its order, with its prices`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe)))

        // When
        val view = showTheCashRegister(event.id.value)

        // Then
        assertThat(view).hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
        assertThat(view).hasMenuItem(lemonadeId).named("Lemonade 25 cl").pricedAtCents(200)
        assertThat(view).hasMenuItem(crepeId).named("Crêpe").pricedAtCents(250)
    }

    // Rule: Only an open stand lets volunteers in

    @Test
    fun `should refuse to show the cash register of an event in preparation`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade))
        events.save(event)

        // When
        val refusal = refusalOf { showTheCashRegister(event.id.value) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id)
    }

    @Test
    fun `should refuse to show the cash register of an unknown event`() {
        val refusal = refusalOf { showTheCashRegister(UUID.fromString("00000000-0000-0000-0000-000000000000")) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }
}
