package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.InvalidCupCount
import com.massbath.eventcashregister.domain.error.InvalidQuantity
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.error.NothingToPay
import com.massbath.eventcashregister.domain.error.SaleAlreadyRecorded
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
import com.massbath.eventcashregister.domain.sale.PaymentMethod.CASH
import com.massbath.eventcashregister.domain.sale.SaleAction.CANCEL_A_SALE
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemorySaleRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.Duration
import java.time.Instant
import java.util.UUID

class PayAnOrderInCashTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val sales = InMemorySaleRepository()
    private val clock = TestClock()
    private val payAnOrderInCash = PayAnOrderInCash(stands, sales, clock)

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

    // The phone draws the sale id before it asks for the payment.
    private fun aSaleId(): SaleId = SaleId(UUID.randomUUID())

    private fun OpenEvent.payInCash(
        saleId: SaleId,
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
    ): SaleView = payAnOrderInCash(anOrderOf(id, saleId, *quantities, cups = cups))

    // Rule: Paying records the order as a sale, at the prices paid

    @Test
    fun `should record an order paid in cash as a sale of the event, at the names, prices and cup deposit paid`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val saleId = aSaleId()

        // When
        villageFair.payInCash(saleId, lemonadeId to 2, crepeId to 1, cups = 2)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .ofEvent(villageFair.id)
            .paidBy(CASH)
            .holdsLinesInOrder("Lemonade 25 cl", "Crêpe")
            .holds("Lemonade 25 cl", priceCents = 200, quantity = 2)
            .holds("Crêpe", priceCents = 250, quantity = 1)
            .withCups(2)
            .atCupDepositOfCents(100)
            .totalingCents(850)
    }

    @Test
    fun `should answer the sale recorded with its id, total and payment method, and offer to cancel it`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val saleId = aSaleId()

        // When
        val sale = villageFair.payInCash(saleId, lemonadeId to 2, crepeId to 1, cups = 2)

        // Then
        assertThat(sale).isEqualTo(SaleView(id = saleId.value, totalCents = 850, paymentMethod = CASH, actions = setOf(CANCEL_A_SALE)))
    }

    @Test
    fun `should keep the time the sale was paid at`() {
        // Given 13/06/2027 at 15:42 in Paris
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        clock.setTo(Instant.parse("2027-06-13T13:42:00Z"))

        // When
        villageFair.payInCash(saleId, crepeId to 1)

        // Then
        assertThat(sales).hasOnlySale(saleId).paidAt(Instant.parse("2027-06-13T13:42:00Z"))
    }

    // Rule: An empty order cannot be paid

    @Test
    fun `should refuse to pay an empty order as there is nothing to pay`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val refusal = refusalOf { villageFair.payInCash(aSaleId(), cups = 0) }

        // Then
        refusal shouldBe NothingToPay::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should record cups paid without any item at the cup deposit alone`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val saleId = aSaleId()

        // When
        val sale = villageFair.payInCash(saleId, cups = 1)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .holdsNoItem()
            .withCups(1)
            .paidBy(CASH)
            .totalingCents(100)
        assertThat(sale).isEqualTo(SaleView(id = saleId.value, totalCents = 100, paymentMethod = CASH, actions = setOf(CANCEL_A_SALE)))
    }

    // Rule: Paying the same order twice records one sale

    @Test
    fun `should answer the sale first recorded, and keep it alone at the time it was first paid, when the same order is paid again`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        val firstPaidAt = clock.instant()
        val firstAnswer = villageFair.payInCash(saleId, lemonadeId to 2)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val answer = villageFair.payInCash(saleId, lemonadeId to 2)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .ofEvent(villageFair.id)
            .totalingCents(400)
            .paidAt(firstPaidAt)
        assertThat(answer).isEqualTo(firstAnswer)
        assertThat(answer).isEqualTo(SaleView(id = saleId.value, totalCents = 400, paymentMethod = CASH, actions = setOf(CANCEL_A_SALE)))
    }

    @Test
    fun `should refuse another order paid under a sale id already recorded, and keep the first sale`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)

        // When
        val refusal = refusalOf { villageFair.payInCash(saleId, crepeId to 1) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .holdsLinesInOrder("Lemonade 25 cl")
            .totalingCents(400)
    }

    @Test
    fun `should refuse an order paid under a sale id already recorded for another event, and keep the first sale in its event`() {
        // Given the summer festival sells the same lemonade at the same price
        val villageFair = givenTheVillageFairOpen()
        val summerLemonadeId = MenuItemId.generate()
        val summerFestival =
            events.saveWithItsStandOpen(
                villageFairInPreparation(name = "Summer festival", menu = menuOf(summerLemonadeId to lemonade), cupDepositCents = 100),
            )
        val saleId = aSaleId()
        val firstPaidAt = clock.instant()
        villageFair.payInCash(saleId, lemonadeId to 2)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val refusal = refusalOf { summerFestival.payInCash(saleId, summerLemonadeId to 2) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .ofEvent(villageFair.id)
            .paidBy(CASH)
            .totalingCents(400)
            .paidAt(firstPaidAt)
    }

    // Rule: An order the cash register does not take is not paid

    @Test
    fun `should refuse to pay an item that is on the menu of another event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val candyFlossId = MenuItemId.generate()
        events.saveWithItsStandOpen(
            villageFairInPreparation(name = "Summer festival", menu = menuOf(candyFlossId to menuItem("Candy floss", Category.FOOD, 300))),
        )

        // When
        val refusal = refusalOf { villageFair.payInCash(aSaleId(), candyFlossId to 1) }

        // Then
        refusal shouldBe MenuItemNotFound::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse to pay cups at a stand that lends none`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 0)

        // When
        val refusal = refusalOf { villageFair.payInCash(aSaleId(), lemonadeId to 1, cups = 1) }

        // Then
        refusal shouldBe StandLendsNoCups::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse to pay an item ordered 0 times`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val refusal = refusalOf { villageFair.payInCash(aSaleId(), lemonadeId to 0) }

        // Then
        refusal shouldBe InvalidQuantity::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse to pay a negative number of cups`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)

        // When
        val refusal = refusalOf { villageFair.payInCash(aSaleId(), lemonadeId to 1, cups = -1) }

        // Then
        refusal shouldBe InvalidCupCount::class
        assertThat(sales).hasNoSale()
    }

    // Rule: Card is offered only at a stand that has a payment terminal

    @Test
    fun `should record an order paid in cash at a stand that has no payment terminal`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.NONE)
        val saleId = aSaleId()

        // When
        villageFair.payInCash(saleId, crepeId to 1)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .ofEvent(villageFair.id)
            .paidBy(CASH)
            .totalingCents(250)
    }

    // Rule: Several phones take payments at once

    @Test
    fun `should record a sale for each phone that takes a payment at the same time`() {
        // Given Léa's and Tom's phones, each with its own sale id
        val villageFair = givenTheVillageFairOpen()
        val leasSale = aSaleId()
        val tomsSale = aSaleId()

        // When
        villageFair.payInCash(leasSale, lemonadeId to 2)
        villageFair.payInCash(tomsSale, crepeId to 1)

        // Then
        assertThat(sales).hasSalesTotalingCents(400, 250)
        assertThat(sales).hasSale(leasSale).ofEvent(villageFair.id).totalingCents(400)
        assertThat(sales).hasSale(tomsSale).ofEvent(villageFair.id).totalingCents(250)
    }

    // A sale is paid only while the stand is open

    @Test
    fun `should refuse to pay an order for an event in preparation`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe), cupDepositCents = 100)
        events.save(event)

        // When
        val refusal = refusalOf { payAnOrderInCash(anOrderOf(event.id, aSaleId(), lemonadeId to 1)) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse to pay an order for an unknown event`() {
        // Given
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        // When
        val refusal = refusalOf { payAnOrderInCash(anOrderOf(unknownEvent, aSaleId(), lemonadeId to 1)) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse an order paid in cash once the stand closed during it, and record no sale`() {
        // Given the order holds 2 lemonades, then the organizer closes the stand
        val villageFair = givenTheVillageFairOpen()
        villageFair.closeTheStand(clock.instant()).also(events::save)

        // When the volunteer has the order paid in cash
        val refusal = refusalOf { villageFair.payInCash(aSaleId(), lemonadeId to 2) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(sales).hasNoSale()
    }
}
