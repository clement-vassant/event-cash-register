package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.error.NothingToPay
import com.massbath.eventcashregister.domain.error.SaleAlreadyRecorded
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.error.StandTakesNoCardPayments
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.sale.PaymentMethod.CARD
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
import java.util.UUID

class PayAnOrderByCardTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val sales = InMemorySaleRepository()
    private val clock = TestClock()
    private val payAnOrderByCard = PayAnOrderByCard(stands, sales, clock)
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

    private fun OpenEvent.payByCard(
        saleId: SaleId,
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
    ): SaleView = payAnOrderByCard(anOrderOf(id, saleId, *quantities, cups = cups))

    private fun OpenEvent.payInCash(
        saleId: SaleId,
        vararg quantities: Pair<MenuItemId, Int>,
    ): SaleView = payAnOrderInCash(anOrderOf(id, saleId, *quantities))

    // Rule: Paying records the order as a sale, at the prices paid

    @Test
    fun `should record an order paid by card as a sale of the event paid by card`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()

        // When
        villageFair.payByCard(saleId, crepeId to 1)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .ofEvent(villageFair.id)
            .paidBy(CARD)
            .holds("Crêpe", priceCents = 250, quantity = 1)
            .totalingCents(250)
    }

    @Test
    fun `should answer the sale paid by card with its id, total and payment method, and offer to cancel it`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val saleId = aSaleId()

        // When
        val sale = villageFair.payByCard(saleId, lemonadeId to 2, crepeId to 1, cups = 2)

        // Then
        assertThat(sale).isEqualTo(SaleView(id = saleId.value, totalCents = 850, paymentMethod = CARD, actions = setOf(CANCEL_A_SALE)))
    }

    // Rule: An empty order cannot be paid

    @Test
    fun `should refuse to pay an empty order by card as there is nothing to pay`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), cups = 0) }

        // Then
        refusal shouldBe NothingToPay::class
        assertThat(sales).hasNoSale()
    }

    // Rule: Paying the same order twice records one sale

    @Test
    fun `should answer the card sale first recorded, and keep it alone at the time it was first paid, when it is paid by card again`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        val firstPaidAt = clock.instant()
        val firstAnswer = villageFair.payByCard(saleId, lemonadeId to 2)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val answer = villageFair.payByCard(saleId, lemonadeId to 2)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .paidBy(CARD)
            .totalingCents(400)
            .paidAt(firstPaidAt)
        assertThat(answer).isEqualTo(firstAnswer)
        assertThat(answer).isEqualTo(SaleView(id = saleId.value, totalCents = 400, paymentMethod = CARD, actions = setOf(CANCEL_A_SALE)))
    }

    @Test
    fun `should refuse to pay by card a sale already paid in cash, and keep the cash sale`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)

        // When
        val refusal = refusalOf { villageFair.payByCard(saleId, lemonadeId to 2) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .paidBy(CASH)
            .totalingCents(400)
    }

    @Test
    fun `should refuse to pay in cash a sale already paid by card, and keep the card sale`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payByCard(saleId, lemonadeId to 2)

        // When
        val refusal = refusalOf { villageFair.payInCash(saleId, lemonadeId to 2) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .paidBy(CARD)
            .totalingCents(400)
    }

    @Test
    fun `should refuse to pay by card under a sale id already recorded for another event, and keep the first sale in its event`() {
        // Given the summer festival sells the same lemonade at the same price
        val villageFair = givenTheVillageFairOpen()
        val summerLemonadeId = MenuItemId.generate()
        val summerFestival =
            events.saveWithItsStandOpen(
                villageFairInPreparation(name = "Summer festival", menu = menuOf(summerLemonadeId to lemonade), cupDepositCents = 100),
            )
        val saleId = aSaleId()
        villageFair.payByCard(saleId, lemonadeId to 2)

        // When
        val refusal = refusalOf { summerFestival.payByCard(saleId, summerLemonadeId to 2) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .ofEvent(villageFair.id)
            .paidBy(CARD)
            .totalingCents(400)
    }

    // Rule: An order the cash register does not take is not paid

    @Test
    fun `should refuse to pay by card an item that is on the menu of another event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val candyFlossId = MenuItemId.generate()
        events.saveWithItsStandOpen(
            villageFairInPreparation(name = "Summer festival", menu = menuOf(candyFlossId to menuItem("Candy floss", Category.FOOD, 300))),
        )

        // When
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), candyFlossId to 1) }

        // Then
        refusal shouldBe MenuItemNotFound::class
        assertThat(sales).hasNoSale()
    }

    // Rule: Card is offered only at a stand that has a payment terminal

    @Test
    fun `should refuse a card payment at a stand that has no payment terminal, and record no sale`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.NONE)

        // When
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), crepeId to 1) }

        // Then
        refusal shouldBe StandTakesNoCardPayments::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse an empty order paid by card at a stand that has no payment terminal as it takes no card payments`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.NONE)

        // When
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), cups = 0) }

        // Then the payment terminal is checked before the order: not NothingToPay
        refusal shouldBe StandTakesNoCardPayments::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse an item of another menu paid by card at a stand that has no payment terminal as it takes no card payments`() {
        // Given
        val villageFair = givenTheVillageFairOpen(paymentTerminal = PaymentTerminal.NONE)
        val candyFlossId = MenuItemId.generate()
        events.saveWithItsStandOpen(
            villageFairInPreparation(name = "Summer festival", menu = menuOf(candyFlossId to menuItem("Candy floss", Category.FOOD, 300))),
        )

        // When
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), candyFlossId to 1) }

        // Then the payment terminal is checked before the order: not MenuItemNotFound
        refusal shouldBe StandTakesNoCardPayments::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse cups paid by card at a stand that lends none and has no payment terminal as it takes no card payments`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 0, paymentTerminal = PaymentTerminal.NONE)

        // When
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), lemonadeId to 1, cups = 1) }

        // Then the payment terminal is checked before the order: not StandLendsNoCups
        refusal shouldBe StandTakesNoCardPayments::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse an order paid by card once the stand closed during it, and record no sale`() {
        // Given the order holds 2 lemonades, then the organizer closes the stand
        val villageFair = givenTheVillageFairOpen()
        villageFair.closeTheStand(clock.instant()).also(events::save)

        // When the volunteer has the order paid by card
        val refusal = refusalOf { villageFair.payByCard(aSaleId(), lemonadeId to 2) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(sales).hasNoSale()
    }
}
