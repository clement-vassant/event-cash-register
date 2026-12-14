package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.checkout.CancelASale
import com.massbath.eventcashregister.application.checkout.PayAnOrderByCard
import com.massbath.eventcashregister.application.checkout.PayAnOrderInCash
import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.sale.PaymentMethod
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
import org.junit.jupiter.api.Test
import java.time.Instant
import java.util.UUID

class ListTheSalesTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val sales = InMemorySaleRepository()
    private val clock = TestClock()
    private val payAnOrderInCash = PayAnOrderInCash(stands, sales, clock)
    private val payAnOrderByCard = PayAnOrderByCard(stands, sales, clock)
    private val cancelASale = CancelASale(stands, sales, clock)
    private val closeTheStand = CloseTheStand(events, clock)
    private val listTheSales = ListTheSales(events, sales)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50, with a cup deposit of 1.00
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheVillageFairOpen(association: AssociationId = ourAssociation): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(
                association = association,
                name = "Village fair",
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = 100,
            ),
        )

    /** Records a sale of [quantities] and [cups] paid by [paidBy] at [at], the time of the server. */
    private fun OpenEvent.sells(
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
        paidBy: PaymentMethod = CASH,
        at: String = "2027-06-13T13:42:00Z",
    ): SaleId {
        clock.setTo(Instant.parse(at))
        val saleId = SaleId(UUID.randomUUID())
        val order = anOrderOf(id, saleId, *quantities, cups = cups)
        when (paidBy) {
            CASH -> payAnOrderInCash(order)
            CARD -> payAnOrderByCard(order)
        }
        return saleId
    }

    private fun listTheSalesOf(eventId: EventId): SalesView = listTheSales(ourAssociation, eventId)

    // Rule: The sales come the most recent first

    @Test
    fun `should list the sales the most recent first`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val firstSale = villageFair.sells(lemonadeId to 2, at = "2027-06-13T13:42:00Z")
        val lastSale = villageFair.sells(crepeId to 1, paidBy = CARD, at = "2027-06-13T13:50:00Z")
        val middleSale = villageFair.sells(crepeId to 2, at = "2027-06-13T13:45:00Z")

        // When
        val view = listTheSalesOf(villageFair.id)

        // Then
        assertThat(view).listsInOrder(listOf(lastSale, middleSale, firstSale))
    }

    @Test
    fun `should list no sale of an event that sold nothing yet`() {
        val villageFair = givenTheVillageFairOpen()

        val view = listTheSalesOf(villageFair.id)

        assertThat(view).listsNoSale()
    }

    @Test
    fun `should not list the sales of another event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val summerFestival = givenTheVillageFairOpen()
        val villageFairSale = villageFair.sells(lemonadeId to 2)
        summerFestival.sells(crepeId to 1)

        // When
        val view = listTheSalesOf(villageFair.id)

        // Then
        assertThat(view).listsInOrder(listOf(villageFairSale))
    }

    // Rule: Each sale shows what was paid, how and when

    @Test
    fun `should show each sale with its items, its cups, its total, its payment method and the time it was paid at`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = villageFair.sells(lemonadeId to 2, crepeId to 1, cups = 2, paidBy = CARD, at = "2027-06-13T13:42:00Z")

        // When
        val view = listTheSalesOf(villageFair.id)

        // Then
        assertThat(view)
            .hasSale(saleId)
            .wasPaidAt(Instant.parse("2027-06-13T13:42:00Z"))
            .isPaidBy(CARD)
            .totalsCents(850)
            .holdsInOrder("Lemonade 25 cl" to 2, "Crêpe" to 1)
            .withCups(2)
            .isNotCancelled()
    }

    // Rule: A cancelled sale is listed too, as cancelled

    @Test
    fun `should list a cancelled sale with the time it was cancelled at`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = villageFair.sells(lemonadeId to 2, at = "2027-06-13T13:42:00Z")
        clock.setTo(Instant.parse("2027-06-13T13:44:00Z"))
        cancelASale(villageFair.id, saleId)

        // When
        val view = listTheSalesOf(villageFair.id)

        // Then
        assertThat(view)
            .hasSale(saleId)
            .wasPaidAt(Instant.parse("2027-06-13T13:42:00Z"))
            .isCancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
    }

    // Rule: The sales are listed while the stand is open and once it is closed

    @Test
    fun `should list the sales once the stand is closed`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val saleId = villageFair.sells(lemonadeId to 2)
        closeTheStand(ourAssociation, villageFair.id)

        // When
        val view = listTheSalesOf(villageFair.id)

        // Then
        assertThat(view).listsInOrder(listOf(saleId))
    }

    @Test
    fun `should refuse to list the sales of an event in preparation as its stand is not open`() {
        val kermesse = villageFairInPreparation(name = "Kermesse", menu = menuOf(lemonadeId to lemonade))
        events.save(kermesse)

        val refusal = refusalOf { listTheSalesOf(kermesse.id) }

        refusal shouldBe EventNotOpen::class
    }

    // Rule: Only the organizer of the association lists its sales

    @Test
    fun `should refuse to list the sales of an event of another association as if it did not exist`() {
        // Given
        val tournament = givenTheVillageFairOpen(association = anotherAssociation)
        tournament.sells(lemonadeId to 2)

        // When
        val refusal = refusalOf { listTheSalesOf(tournament.id) }

        // Then
        refusal shouldBe EventNotFound::class
    }
}
