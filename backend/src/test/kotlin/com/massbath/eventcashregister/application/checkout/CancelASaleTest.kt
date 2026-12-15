package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.SaleAlreadyCancelled
import com.massbath.eventcashregister.domain.error.SaleCancelled
import com.massbath.eventcashregister.domain.error.SaleNotFound
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.sale.PaymentMethod.CARD
import com.massbath.eventcashregister.domain.sale.PaymentMethod.CASH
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

class CancelASaleTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val sales = InMemorySaleRepository()
    private val clock = TestClock()
    private val payAnOrderInCash = PayAnOrderInCash(stands, sales, clock)
    private val payAnOrderByCard = PayAnOrderByCard(stands, sales, clock)
    private val cancelASale = CancelASale(stands, sales, clock)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheVillageFairOpen(): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(
                name = "Village fair",
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = 100,
            ),
        )

    // The phone draws the sale id before it asks for the payment.
    private fun aSaleId(): SaleId = SaleId(UUID.randomUUID())

    private fun OpenEvent.payInCash(
        saleId: SaleId,
        vararg quantities: Pair<MenuItemId, Int>,
    ): SaleView = payAnOrderInCash(anOrderOf(id, saleId, *quantities))

    private fun OpenEvent.payByCard(
        saleId: SaleId,
        vararg quantities: Pair<MenuItemId, Int>,
    ): SaleView = payAnOrderByCard(anOrderOf(id, saleId, *quantities))

    // Rule: A cancelled sale stays recorded, as cancelled

    @Test
    fun `should keep a cancelled sale paid in cash recorded, as cancelled, with the items it held`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)

        // When
        cancelASale(villageFair.id, saleId)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .isCancelled()
            .ofEvent(villageFair.id)
            .paidBy(CASH)
            .holdsLinesInOrder("Lemonade 25 cl")
            .holds("Lemonade 25 cl", priceCents = 200, quantity = 2)
            .totalingCents(400)
    }

    @Test
    fun `should keep the time the sale was cancelled at, and the time it was paid at`() {
        // Given a sale paid on 13/06/2027 at 15:42 in Paris
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        clock.setTo(Instant.parse("2027-06-13T13:42:00Z"))
        villageFair.payInCash(saleId, crepeId to 1)

        // When it is cancelled at 15:44
        clock.setTo(Instant.parse("2027-06-13T13:44:00Z"))
        cancelASale(villageFair.id, saleId)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
    }

    // Rule: Once the sale is cancelled, the volunteer reads what to give back
    // Rule: Only the sale just recorded on this phone is offered to cancel (a cancelled sale is not offered again)

    @Test
    fun `should answer a cancelled sale paid in cash with its total and payment method, and no action`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)

        // When
        val cancelled = cancelASale(villageFair.id, saleId)

        // Then
        assertThat(cancelled).isEqualTo(SaleView(id = saleId.value, totalCents = 400, paymentMethod = CASH, actions = emptySet()))
    }

    @Test
    fun `should cancel a sale paid by card and answer it with its total and payment method, and no action`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payByCard(saleId, lemonadeId to 2)

        // When
        val cancelled = cancelASale(villageFair.id, saleId)

        // Then
        assertThat(cancelled).isEqualTo(SaleView(id = saleId.value, totalCents = 400, paymentMethod = CARD, actions = emptySet()))
        assertThat(sales).hasOnlySale(saleId).isCancelled().paidBy(CARD)
    }

    // Rule: A sale already cancelled is not cancelled again

    @Test
    fun `should refuse to cancel a sale already cancelled, and keep the time it was first cancelled at`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)
        clock.advanceBy(Duration.ofMinutes(2))
        val firstCancelledAt = clock.instant()
        cancelASale(villageFair.id, saleId)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val refusal = refusalOf { cancelASale(villageFair.id, saleId) }

        // Then
        refusal shouldBe SaleAlreadyCancelled::class
        assertThat(sales).hasOnlySale(saleId).cancelledAt(firstCancelledAt)
    }

    // Rule: A sale the cash register does not hold is not cancelled

    @Test
    fun `should refuse to cancel a sale that was never recorded`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val refusal = refusalOf { cancelASale(villageFair.id, aSaleId()) }

        // Then
        refusal shouldBe SaleNotFound::class
        assertThat(sales).hasNoSale()
    }

    @Test
    fun `should refuse to cancel the sale of another event, and leave it not cancelled`() {
        // Given the school fair has a sale of 2.50 paid in cash
        val villageFair = givenTheVillageFairOpen()
        val pancakeId = MenuItemId.generate()
        val schoolFair =
            events.saveWithItsStandOpen(
                villageFairInPreparation(name = "School fair", menu = menuOf(pancakeId to menuItem("Pancake", Category.FOOD, 250))),
            )
        val schoolFairSale = aSaleId()
        schoolFair.payInCash(schoolFairSale, pancakeId to 1)

        // When
        val refusal = refusalOf { cancelASale(villageFair.id, schoolFairSale) }

        // Then
        refusal shouldBe SaleNotFound::class
        assertThat(sales)
            .hasOnlySale(schoolFairSale)
            .isNotCancelled()
            .ofEvent(schoolFair.id)
            .totalingCents(250)
    }

    // Rule: The order of the cancelled sale comes back, to be corrected and paid again

    @Test
    fun `should record a card sale next to the cancelled cash sale when the wrong payment method is corrected`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val cashSale = aSaleId()
        villageFair.payInCash(cashSale, lemonadeId to 2)
        cancelASale(villageFair.id, cashSale)
        val cardSale = aSaleId()

        // When
        villageFair.payByCard(cardSale, lemonadeId to 2)

        // Then
        assertThat(sales).hasSalesTotalingCents(400, 400)
        assertThat(sales)
            .hasSale(cardSale)
            .isNotCancelled()
            .ofEvent(villageFair.id)
            .paidBy(CARD)
            .totalingCents(400)
        assertThat(sales).hasCancelledSale(cashSale).paidBy(CASH).totalingCents(400)
    }

    // Rule: A cancelled sale is never paid again: paying its order records a new sale

    @Test
    fun `should record a new sale next to the cancelled one when the same order is paid again the same way`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val cancelledSale = aSaleId()
        villageFair.payInCash(cancelledSale, lemonadeId to 2)
        cancelASale(villageFair.id, cancelledSale)
        val newSale = aSaleId()

        // When
        villageFair.payInCash(newSale, lemonadeId to 2)

        // Then
        assertThat(sales).hasSalesTotalingCents(400, 400)
        assertThat(sales).hasCancelledSale(cancelledSale).totalingCents(400)
        assertThat(sales)
            .hasSale(newSale)
            .isNotCancelled()
            .paidBy(CASH)
            .totalingCents(400)
    }

    @Test
    fun `should refuse the same order paid in cash under the id of a cancelled sale, and keep the sale cancelled`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)
        val cancelledAt = clock.instant()
        cancelASale(villageFair.id, saleId)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val refusal = refusalOf { villageFair.payInCash(saleId, lemonadeId to 2) }

        // Then
        refusal shouldBe SaleCancelled::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .cancelledAt(cancelledAt)
            .paidBy(CASH)
            .totalingCents(400)
    }

    @Test
    fun `should refuse an order paid by card under the id of a cancelled sale, and keep the sale cancelled`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payByCard(saleId, lemonadeId to 2)
        cancelASale(villageFair.id, saleId)

        // When
        val refusal = refusalOf { villageFair.payByCard(saleId, lemonadeId to 2) }

        // Then
        refusal shouldBe SaleCancelled::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .isCancelled()
            .paidBy(CARD)
            .totalingCents(400)
    }

    // Rule: Once the stand is closed, a sale is no longer cancelled

    @Test
    fun `should refuse to cancel a sale once the stand is closed, and leave it not cancelled`() {
        // Given a volunteer just had an order of 2 lemonades paid in cash, then the organizer closes the stand
        val villageFair = givenTheVillageFairOpen()
        val saleId = aSaleId()
        villageFair.payInCash(saleId, lemonadeId to 2)
        villageFair.closeTheStand(clock.instant()).also(events::save)

        // When
        val refusal = refusalOf { cancelASale(villageFair.id, saleId) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(sales)
            .hasOnlySale(saleId)
            .isNotCancelled()
            .paidBy(CASH)
            .totalingCents(400)
    }

    @Test
    fun `should refuse to cancel a sale of an event whose stand is not open`() {
        // Given
        val schoolFair = villageFairInPreparation(name = "School fair", menu = menuOf(lemonadeId to lemonade)).also(events::save)

        // When
        val refusal = refusalOf { cancelASale(schoolFair.id, aSaleId()) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(sales).hasNoSale()
    }
}
