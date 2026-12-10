package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.checkout.CancelASale
import com.massbath.eventcashregister.application.checkout.PayAnOrderByCard
import com.massbath.eventcashregister.application.checkout.PayAnOrderInCash
import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.application.checkout.ReturnCups
import com.massbath.eventcashregister.application.checkout.ReturnCupsRequest
import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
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
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryCupReturnRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemorySaleRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class ShowTheEventReportTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val sales = InMemorySaleRepository()
    private val cupReturns = InMemoryCupReturnRepository()
    private val clock = TestClock()
    private val payAnOrderInCash = PayAnOrderInCash(stands, sales, clock)
    private val payAnOrderByCard = PayAnOrderByCard(stands, sales, clock)
    private val cancelASale = CancelASale(stands, sales, clock)
    private val returnCups = ReturnCups(stands, cupReturns, clock)
    private val closeTheStand = CloseTheStand(events, clock)
    private val showTheEventReport = ShowTheEventReport(events, sales, cupReturns)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50, with a cup deposit of 1.00
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheVillageFairOpen(
        cashFloatCents: Long = 5_000,
        cupDepositCents: Long = 100,
    ): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(
                name = "Village fair",
                cashFloatCents = cashFloatCents,
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = cupDepositCents,
            ),
        )

    /** Records a sale of [quantities] and [cups] paid by [paymentMethod] at the stand of this event. */
    private fun OpenEvent.sells(
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
        paidBy: PaymentMethod = CASH,
    ): SaleId {
        val saleId = SaleId(UUID.randomUUID())
        val order = anOrderOf(id, saleId, *quantities, cups = cups)
        when (paidBy) {
            CASH -> payAnOrderInCash(order)
            CARD -> payAnOrderByCard(order)
        }
        return saleId
    }

    /** Records a sale as [sells] does, then cancels it. */
    private fun OpenEvent.sellsThenCancels(
        vararg quantities: Pair<MenuItemId, Int>,
        cups: Int = 0,
    ) {
        cancelASale(id, sells(*quantities, cups = cups))
    }

    /** Records a cup return of [cups] at the stand of this event. */
    private fun OpenEvent.getsCupsBack(cups: Int) {
        returnCups(ReturnCupsRequest(id, CupReturnId(UUID.randomUUID()), ReturnedCups.create(cups)))
    }

    private fun OpenEvent.report(): EventReportView = showTheEventReport(ourAssociation, id)

    // Rule: The organizer shows the report while the stand is open, and once it is closed

    @Test
    fun `should show a provisional report while the stand is open`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).isProvisional().hasTotalPaidOfCents(400)
    }

    @Test
    fun `should show a final report once the stand is closed`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2)
        closeTheStand(ourAssociation, villageFair.id)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).isFinal().hasTotalPaidOfCents(400)
    }

    @Test
    fun `should refuse the report of an event in preparation as its stand is not open`() {
        // Given
        val schoolFair = villageFairInPreparation(name = "School fair", menu = menuOf(lemonadeId to lemonade)).also(events::save)

        // When
        val refusal = refusalOf { showTheEventReport(ourAssociation, schoolFair.id) }

        // Then
        refusal shouldBe EventNotOpen::class
    }

    @Test
    fun `should refuse the report of an unknown event`() {
        val refusal = refusalOf { showTheEventReport(ourAssociation, EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))) }

        refusal shouldBe EventNotFound::class
    }

    @Test
    fun `should refuse the report of an event of another association as if it did not exist`() {
        // Given
        val theirEvent =
            events.saveWithItsStandOpen(villageFairInPreparation(association = anotherAssociation, menu = menuOf(lemonadeId to lemonade)))

        // When
        val refusal = refusalOf { showTheEventReport(ourAssociation, theirEvent.id) }

        // Then
        refusal shouldBe EventNotFound::class
    }

    // Rule: The total paid adds up the sales, cup deposits included, and is split by payment method

    @Test
    fun `should add up the sales paid in cash and by card, cup deposits included, and split them by payment method`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2, crepeId to 1, cups = 2, paidBy = CASH)
        villageFair.sells(crepeId to 1, paidBy = CARD)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .countsSales(2)
            .hasTotalPaidOfCents(1_100)
            .hasPaidInCashCents(850)
            .hasPaidByCardCents(250)
    }

    @Test
    fun `should show a report of no sale at 0`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .countsSales(0)
            .hasTotalPaidOfCents(0)
            .hasPaidInCashCents(0)
            .hasPaidByCardCents(0)
            .countsCancelledSales(0, totalingCents = 0)
    }

    @Test
    fun `should not count the sales of another event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2)
        val pancakeId = MenuItemId.generate()
        val schoolFair =
            events.saveWithItsStandOpen(
                villageFairInPreparation(name = "School fair", menu = menuOf(pancakeId to menuItem("Pancake", Category.FOOD, 250))),
            )
        schoolFair.sells(pancakeId to 1)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).countsSales(1).hasTotalPaidOfCents(400)
    }

    // Rule: A cancelled sale counts in no total, and is told apart

    @Test
    fun `should count a cancelled sale neither in the total, the items nor the cups`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 1, cups = 1)
        villageFair.sellsThenCancels(lemonadeId to 2, cups = 2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .hasTotalPaidOfCents(300)
            .hasPaidInCashCents(300)
            .lists("Lemonade 25 cl", soldTimes = 1, forCents = 200)
            .hasCupsLent(1)
            .hasCupDepositsPaidOfCents(100)
    }

    @Test
    fun `should count the cancelled sales apart, with their total`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 1, cups = 1)
        villageFair.sellsThenCancels(lemonadeId to 2, cups = 2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).countsSales(1).countsCancelledSales(1, totalingCents = 600)
    }

    @Test
    fun `should not expect the cash of a cancelled sale in the cash box`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cashFloatCents = 5_000)
        villageFair.sells(lemonadeId to 1, cups = 1)
        villageFair.sellsThenCancels(lemonadeId to 2, cups = 2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).expectsCashOfCents(5_300)
    }

    // Rule: The expected cash is the cash float plus the sales paid in cash

    @Test
    fun `should expect the cash float plus the sales paid in cash, not those paid by card`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cashFloatCents = 5_000)
        villageFair.sells(lemonadeId to 2, crepeId to 1, cups = 2, paidBy = CASH)
        villageFair.sells(crepeId to 1, paidBy = CARD)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).expectsCashOfCents(5_850)
    }

    @Test
    fun `should expect the cash float alone when nothing was sold`() {
        val villageFair = givenTheVillageFairOpen(cashFloatCents = 5_000)

        val report = villageFair.report()

        assertThat(report).expectsCashOfCents(5_000)
    }

    @Test
    fun `should take the cup deposits refunded out of the expected cash, even those paid by card`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cashFloatCents = 5_000)
        villageFair.sells(lemonadeId to 2, cups = 2, paidBy = CARD)
        villageFair.getsCupsBack(2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).expectsCashOfCents(4_800)
    }

    // Rule: The detail lists every item of the menu, in the order of the menu, with the quantity sold and its amount

    @Test
    fun `should add up the quantities and amounts of an item across sales`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2, crepeId to 1, paidBy = CASH)
        villageFair.sells(crepeId to 1, paidBy = CARD)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .lists("Lemonade 25 cl", soldTimes = 2, forCents = 400)
            .lists("Crêpe", soldTimes = 2, forCents = 500)
            .hasItemsTotalOfCents(900)
    }

    @Test
    fun `should list the items in the order of the menu, not of the sales`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(crepeId to 1)
        villageFair.sells(lemonadeId to 1)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).listsItemsInOrder("Lemonade 25 cl", "Crêpe")
    }

    @Test
    fun `should list an item nobody bought at 0`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).lists("Crêpe", soldTimes = 0, forCents = 0)
    }

    // Rule: Cup deposits are counted apart from the items

    @Test
    fun `should count the cups lent and the cup deposits paid apart from the items`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 2, cups = 2, paidBy = CASH)
        villageFair.sells(lemonadeId to 1, cups = 1, paidBy = CARD)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .lendsCups()
            .hasCupsLent(3)
            .hasCupDepositsPaidOfCents(300)
            .hasItemsTotalOfCents(600)
    }

    @Test
    fun `should count a sale of cups alone in the cup deposits, not in the items`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(cups = 2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .hasItemsTotalOfCents(0)
            .hasCupDepositsPaidOfCents(200)
            .hasTotalPaidOfCents(200)
    }

    @Test
    fun `should tell that a stand that lends no cups lends none`() {
        // Given
        val petanqueTournament = givenTheVillageFairOpen(cupDepositCents = 0)
        petanqueTournament.sells(crepeId to 1)

        // When
        val report = petanqueTournament.report()

        // Then
        assertThat(report).lendsNoCups().hasCupsLent(0).hasCupDepositsPaidOfCents(0)
    }

    // Rule: The cups not returned are the cups lent less the cups returned

    @Test
    fun `should count the cups returned, the cup deposits refunded and the cups not returned`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(lemonadeId to 3, cups = 3)
        villageFair.getsCupsBack(2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report)
            .hasCupsReturned(2)
            .hasCupDepositsRefundedOfCents(200)
            .hasCupsNotReturned(1)
    }

    @Test
    fun `should count fewer cups not returned than none when more cups came back than the sales hold`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        villageFair.sells(cups = 1)
        villageFair.getsCupsBack(3)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).hasCupsNotReturned(-2)
    }

    @Test
    fun `should not count the cup returns of another event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val summerFestival = givenTheVillageFairOpen()
        summerFestival.getsCupsBack(2)

        // When
        val report = villageFair.report()

        // Then
        assertThat(report).hasCupsReturned(0).hasCupDepositsRefundedOfCents(0)
    }
}
