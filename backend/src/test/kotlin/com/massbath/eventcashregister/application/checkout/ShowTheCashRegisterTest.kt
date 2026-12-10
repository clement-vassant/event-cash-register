package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class ShowTheCashRegisterTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val showTheCashRegister = ShowTheCashRegister(stands)

    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    // Rule: The cash register shows the name of the event and its menu

    @Test
    fun `should show the name of the event in its cash register`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(name = "Village fair", menu = menuOf(lemonadeId to lemonade)))

        val view = showTheCashRegister(event.id)

        assertThat(view).isNamed("Village fair")
    }

    @Test
    fun `should show the menu in its order, with its prices`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe)))

        // When
        val view = showTheCashRegister(event.id)

        // Then
        assertThat(view).hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
        assertThat(view).hasMenuItem(lemonadeId).named("Lemonade 25 cl").pricedAtCents(200)
        assertThat(view).hasMenuItem(crepeId).named("Crêpe").pricedAtCents(250)
    }

    // Rule: The cash register shows the cup deposit of a stand that lends cups

    @Test
    fun `should show the cup deposit of a stand that lends cups`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), cupDepositCents = 100))

        // When
        val view = showTheCashRegister(event.id)

        // Then
        assertThat(view).lendsCups().hasCupDepositOfCents(100)
    }

    // Rule: A stand that lends no cups takes none in an order

    @Test
    fun `should tell that a stand without a cup deposit lends no cups`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), cupDepositCents = 0))

        // When
        val view = showTheCashRegister(event.id)

        // Then
        assertThat(view).doesNotLendCups().hasCupDepositOfCents(0)
    }

    // Rule: Only a stand that lends cups refunds returned cups

    @Test
    fun `should offer to return cups, next to taking an order, in the cash register of a stand that lends cups`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), cupDepositCents = 100))

        // When
        val view = showTheCashRegister(event.id)

        // Then
        assertThat(view).offersToTakeAnOrderAndToReturnCups()
    }

    @Test
    fun `should not offer to return cups in the cash register of a stand that lends no cups`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(crepeId to crepe), cupDepositCents = 0))

        // When
        val view = showTheCashRegister(event.id)

        // Then
        assertThat(view).doesNotOfferToReturnCups()
    }

    // Rule: Only an open stand lets volunteers in

    @Test
    fun `should offer to take an order in the cash register of an open stand`() {
        // Given
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        // When
        val view = showTheCashRegister(event.id)

        // Then
        assertThat(view).offersToTakeAnOrder()
    }

    @Test
    fun `should refuse to show the cash register of an event in preparation`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade))
        events.save(event)

        // When
        val refusal = refusalOf { showTheCashRegister(event.id) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id)
    }

    @Test
    fun `should refuse to show the cash register of an unknown event`() {
        val refusal = refusalOf { showTheCashRegister(EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse to show the cash register of a closed stand to a volunteer still in it`() {
        // Given
        val event = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe)))

        // When
        val refusal = refusalOf { showTheCashRegister(event.id) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(events).hasEventUnchanged(event).hasClosedEvent(event.id)
    }
}
