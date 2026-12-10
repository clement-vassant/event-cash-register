package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.InvalidCupCount
import com.massbath.eventcashregister.domain.error.InvalidQuantity
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.error.StandLendsNoCups
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.stand.OrderSelection
import com.massbath.eventcashregister.domain.stand.StandAction
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.time.Instant
import java.util.UUID

class TakeAnOrderTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val takeAnOrder = TakeAnOrder(stands)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheVillageFairOpen(
        cupDepositCents: Long = 100,
        paymentTerminal: PaymentTerminal = PaymentTerminal.AVAILABLE,
    ): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(
                name = "Village fair",
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = cupDepositCents,
                paymentTerminal = paymentTerminal,
            ),
        )

    private fun OpenEvent.order(
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
    ): OrderView = takeAnOrder(TakeAnOrderRequest(id, OrderSelection.create(quantities.toMap(), cups)))

    // Rule: An order is made of items of the menu, each with its quantity

    @Test
    fun `should price an item ordered twice at twice its menu price`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val order = villageFair.order(lemonadeId to 2)

        // Then
        assertThat(order)
            .holdsOnly(lemonadeId)
            .named("Lemonade 25 cl")
            .pricedAtCents(200)
            .times(2)
            .amountingToCents(400)
    }

    @Test
    fun `should list the lines in the order of the menu, whatever the order the items were added in`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val order = villageFair.order(crepeId to 1, lemonadeId to 1)

        // Then
        assertThat(order).holdsLinesInOrder(listOf(lemonadeId, crepeId))
    }

    @Test
    fun `should refuse an item that is on the menu of another event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val candyFlossId = MenuItemId.generate()
        events.saveWithItsStandOpen(
            villageFairInPreparation(name = "Summer festival", menu = menuOf(candyFlossId to menuItem("Candy floss", Category.FOOD, 300))),
        )

        // When
        val refusal = refusalOf { villageFair.order(candyFlossId to 1) }

        // Then
        refusal shouldBe MenuItemNotFound::class
        assertThat(events).hasEventUnchanged(villageFair)
    }

    // Rule: The total is the items at their menu price plus the cups at the cup deposit

    @Test
    fun `should total the items at their menu price plus the cups at the cup deposit`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val order = villageFair.order(lemonadeId to 2, crepeId to 1, cups = 2)

        // Then
        assertThat(order)
            .hasCups(2)
            .hasCupDepositOfCents(100)
            .hasCupDepositTotalOfCents(200)
            .totalsCents(850)
    }

    @Test
    fun `should charge no cup deposit to a customer who takes no cup`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val order = villageFair.order(lemonadeId to 2, cups = 0)

        // Then
        assertThat(order).hasNoCups().hasCupDepositTotalOfCents(0).totalsCents(400)
    }

    @Test
    fun `should total cups taken without any item at the cup deposit alone`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val order = villageFair.order(cups = 1)

        // Then
        assertThat(order).isEmpty().hasCups(1).totalsCents(100)
    }

    @Test
    fun `should total an empty order at zero`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val order = villageFair.order()

        // Then
        assertThat(order).isEmpty().hasNoCups().totalsCents(0)
    }

    // Pay an order — Rule: An empty order cannot be paid

    @Test
    fun `should offer to pay in cash and by card an order that holds an item`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val order = villageFair.order(crepeId to 1)

        // Then
        assertThat(order).offers(StandAction.PAY_AN_ORDER_IN_CASH, StandAction.PAY_AN_ORDER_BY_CARD)
    }

    @Test
    fun `should offer to pay in cash and by card an order of cups without any item`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val order = villageFair.order(cups = 1)

        // Then
        assertThat(order).offers(StandAction.PAY_AN_ORDER_IN_CASH, StandAction.PAY_AN_ORDER_BY_CARD)
    }

    @Test
    fun `should offer neither cash nor card for an empty order`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val order = villageFair.order()

        // Then
        assertThat(order).offersNoAction()
    }

    // Pay an order — Rule: Card is offered only at a stand that has a payment terminal

    @Test
    fun `should offer to pay in cash and by card an order of a stand that has a payment terminal`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.AVAILABLE)

        // When
        val order = villageFair.order(crepeId to 1)

        // Then
        assertThat(order).offers(StandAction.PAY_AN_ORDER_IN_CASH, StandAction.PAY_AN_ORDER_BY_CARD)
    }

    @Test
    fun `should offer to pay in cash only an order of a stand that has no payment terminal`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.NONE)

        // When
        val order = villageFair.order(crepeId to 1)

        // Then
        assertThat(order).offers(StandAction.PAY_AN_ORDER_IN_CASH)
    }

    @Test
    fun `should offer to pay in cash only an order of cups without any item of a stand that has no payment terminal`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100, paymentTerminal = PaymentTerminal.NONE)

        // When
        val order = villageFair.order(cups = 1)

        // Then
        assertThat(order).offers(StandAction.PAY_AN_ORDER_IN_CASH)
    }

    @Test
    fun `should offer no payment for an empty order of a stand that has no payment terminal`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.NONE)

        // When
        val order = villageFair.order()

        // Then
        assertThat(order).offersNoAction()
    }

    // Rule: A stand that lends no cups takes none in an order

    @Test
    fun `should price an order without cups at a stand that lends none`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 0)

        // When
        val order = villageFair.order(lemonadeId to 1)

        // Then
        assertThat(order).hasNoCups().hasCupDepositOfCents(0).totalsCents(200)
    }

    @Test
    fun `should refuse cups at a stand that lends none`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 0)

        // When
        val refusal = refusalOf { villageFair.order(lemonadeId to 1, cups = 1) }

        // Then
        refusal shouldBe StandLendsNoCups::class
        assertThat(events).hasEventUnchanged(villageFair)
    }

    // Rule: An item counts at least 1, and cups at least 0

    @ParameterizedTest(name = "{0} lemonades")
    @ValueSource(ints = [0, -1])
    fun `should refuse an item ordered less than once`(quantity: Int) {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val refusal = refusalOf { villageFair.order(lemonadeId to quantity) }

        // Then
        refusal shouldBe InvalidQuantity::class
        assertThat(events).hasEventUnchanged(villageFair)
    }

    @Test
    fun `should refuse a negative number of cups`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val refusal = refusalOf { villageFair.order(lemonadeId to 1, cups = -1) }

        // Then
        refusal shouldBe InvalidCupCount::class
        assertThat(events).hasEventUnchanged(villageFair)
    }

    // Rule: Each phone composes its own order

    @Test
    fun `should leave the event unchanged once an order is priced, so that phones never clash`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        villageFair.order(lemonadeId to 2, cups = 2)

        // Then
        assertThat(events).hasEventUnchanged(villageFair)
    }

    // An order exists only while the stand is open

    @Test
    fun `should refuse to price an order for an event in preparation`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe), cupDepositCents = 100)
        events.save(event)

        // When
        val refusal = refusalOf { takeAnOrder(TakeAnOrderRequest(event.id, OrderSelection.create(mapOf(lemonadeId to 1), cups = 0))) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id)
    }

    @Test
    fun `should refuse to price an order for an unknown event`() {
        // Given
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        // When
        val refusal = refusalOf { takeAnOrder(TakeAnOrderRequest(unknownEvent, OrderSelection.create(mapOf(lemonadeId to 1), cups = 0))) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse to price an order once the stand closed during it`() {
        // Given the order holds 2 lemonades, then the organizer closes the stand
        val villageFair = givenTheVillageFairOpen()
        villageFair.order(lemonadeId to 2)
        val closed = villageFair.closeTheStand(Instant.parse("2027-06-13T21:10:00Z")).also(events::save)

        // When the volunteer adds a crêpe
        val refusal = refusalOf { villageFair.order(lemonadeId to 2, crepeId to 1) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(events).hasEventUnchanged(closed).hasClosedEvent(villageFair.id)
    }
}
