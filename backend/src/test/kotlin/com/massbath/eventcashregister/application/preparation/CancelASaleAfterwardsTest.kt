package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.checkout.CancelASale
import com.massbath.eventcashregister.application.checkout.PayAnOrderInCash
import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.SaleAlreadyCancelled
import com.massbath.eventcashregister.domain.error.SaleNotFound
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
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

class CancelASaleAfterwardsTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val sales = InMemorySaleRepository()
    private val clock = TestClock()
    private val payAnOrderInCash = PayAnOrderInCash(stands, sales, clock)
    private val cancelASale = CancelASale(stands, sales, clock)
    private val closeTheStand = CloseTheStand(events, clock)
    private val listTheSales = ListTheSales(events, sales)
    private val cancelASaleAfterwards = CancelASaleAfterwards(events, sales, clock)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheStandOpen(
        name: String = "Village fair",
        association: AssociationId = ourAssociation,
    ): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(association = association, name = name, menu = menuOf(lemonadeId to lemonade, crepeId to crepe)),
        )

    /** Records a sale of [quantities] paid in cash at [at], the time of the server. */
    private fun OpenEvent.sells(
        vararg quantities: Pair<MenuItemId, Int>,
        at: String = "2027-06-13T13:42:00Z",
    ): SaleId {
        clock.setTo(Instant.parse(at))
        val saleId = SaleId(UUID.randomUUID())
        payAnOrderInCash(anOrderOf(id, saleId, *quantities))
        return saleId
    }

    // Rule: Only a paid sale is offered to cancel

    @Test
    fun `should offer to cancel a paid sale in the list of the sales`() {
        val villageFair = givenTheStandOpen()
        val saleId = villageFair.sells(lemonadeId to 2)

        val view = listTheSales(ourAssociation, villageFair.id)

        assertThat(view).hasSale(saleId).offersToCancelItAfterwards()
    }

    @Test
    fun `should not offer to cancel a cancelled sale in the list of the sales`() {
        val villageFair = givenTheStandOpen()
        val saleId = villageFair.sells(lemonadeId to 2)
        cancelASale(villageFair.id, saleId)

        val view = listTheSales(ourAssociation, villageFair.id)

        assertThat(view).hasSale(saleId).offersNothing()
    }

    // Rule: A cancelled sale stays recorded, as cancelled, at the time of the server

    @Test
    fun `should keep the sale recorded, as cancelled at the time of the server, with everything it held`() {
        // Given a sale paid on 13/06/2027 at 15:42 in Paris
        val villageFair = givenTheStandOpen()
        val saleId = villageFair.sells(lemonadeId to 2, at = "2027-06-13T13:42:00Z")

        // When the organizer cancels it at 22:30
        clock.setTo(Instant.parse("2027-06-13T20:30:00Z"))
        cancelASaleAfterwards(ourAssociation, villageFair.id, saleId)

        // Then
        assertThat(sales)
            .hasOnlySale(saleId)
            .cancelledAt(Instant.parse("2027-06-13T20:30:00Z"))
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
            .ofEvent(villageFair.id)
            .paidBy(CASH)
            .holds("Lemonade 25 cl", priceCents = 200, quantity = 2)
            .totalingCents(400)
    }

    // Rule: The organizer cancels a sale while the stand is open and once it is closed

    @Test
    fun `should cancel a sale once the stand is closed, and leave the stand closed`() {
        // Given
        val villageFair = givenTheStandOpen()
        val saleId = villageFair.sells(lemonadeId to 2)
        closeTheStand(ourAssociation, villageFair.id)

        // When
        cancelASaleAfterwards(ourAssociation, villageFair.id, saleId)

        // Then
        assertThat(sales).hasOnlySale(saleId).isCancelled()
        assertThat(events).hasClosedEvent(villageFair.id)
    }

    @Test
    fun `should refuse to cancel a sale of an event in preparation as its stand is not open`() {
        val kermesse = villageFairInPreparation(name = "Kermesse", menu = menuOf(lemonadeId to lemonade)).also(events::save)

        val refusal = refusalOf { cancelASaleAfterwards(ourAssociation, kermesse.id, SaleId(UUID.randomUUID())) }

        refusal shouldBe EventNotOpen::class
    }

    // Rule: A sale already cancelled is not cancelled again

    @Test
    fun `should refuse to cancel a sale a volunteer cancelled meanwhile, and keep the time it was cancelled at`() {
        // Given a volunteer cancelled the sale of 15:42 at 15:44
        val villageFair = givenTheStandOpen()
        val saleId = villageFair.sells(lemonadeId to 2, at = "2027-06-13T13:42:00Z")
        clock.setTo(Instant.parse("2027-06-13T13:44:00Z"))
        cancelASale(villageFair.id, saleId)

        // When the organizer cancels it at 22:30
        clock.setTo(Instant.parse("2027-06-13T20:30:00Z"))
        val refusal = refusalOf { cancelASaleAfterwards(ourAssociation, villageFair.id, saleId) }

        // Then
        refusal shouldBe SaleAlreadyCancelled::class
        assertThat(sales).hasOnlySale(saleId).cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
    }

    // Rule: Only the sales of the event, in the association of the organizer, are cancelled

    @Test
    fun `should refuse to cancel the sale of another event, and leave it not cancelled`() {
        // Given
        val villageFair = givenTheStandOpen()
        val kermesse = givenTheStandOpen(name = "Kermesse")
        val kermesseSale = kermesse.sells(crepeId to 1)

        // When
        val refusal = refusalOf { cancelASaleAfterwards(ourAssociation, villageFair.id, kermesseSale) }

        // Then
        refusal shouldBe SaleNotFound::class
        assertThat(sales).hasOnlySale(kermesseSale).isNotCancelled().totalingCents(250)
    }

    @Test
    fun `should refuse to cancel a sale of an event of another association, and leave it not cancelled`() {
        // Given
        val tournament = givenTheStandOpen(name = "Tournament", association = anotherAssociation)
        val tournamentSale = tournament.sells(crepeId to 1)

        // When
        val refusal = refusalOf { cancelASaleAfterwards(ourAssociation, tournament.id, tournamentSale) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(sales).hasOnlySale(tournamentSale).isNotCancelled()
    }
}
