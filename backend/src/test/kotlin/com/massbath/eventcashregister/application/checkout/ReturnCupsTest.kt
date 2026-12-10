package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.application.checkout.PayAnOrderRequestFixtures.anOrderOf
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.error.CupReturnAlreadyRecorded
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.NoCupsToReturn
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
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.sale.PaymentMethod.CARD
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryCupReturnRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemorySaleRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryStandRepository
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource
import java.time.Duration
import java.time.Instant
import java.util.UUID

class ReturnCupsTest {
    private val events = InMemoryEventRepository()
    private val stands = InMemoryStandRepository(events)
    private val cupReturns = InMemoryCupReturnRepository()
    private val sales = InMemorySaleRepository()
    private val clock = TestClock()
    private val returnCups = ReturnCups(stands, cupReturns, clock)
    private val payAnOrderInCash = PayAnOrderInCash(stands, sales, clock)
    private val payAnOrderByCard = PayAnOrderByCard(stands, sales, clock)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheVillageFairOpen(cupDepositCents: Long = 100): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(
                name = "Village fair",
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = cupDepositCents,
            ),
        )

    private fun givenThePetanqueTournamentOpenLendingNoCups(): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(name = "Pétanque tournament", menu = menuOf(crepeId to crepe), cupDepositCents = 0),
        )

    // The phone draws the cup return id before it asks for the refund.
    private fun aCupReturnId(): CupReturnId = CupReturnId(UUID.randomUUID())

    // The number of returned cups is checked as the request is made, before the use case reads the stand.
    private fun OpenEvent.refund(
        cupReturnId: CupReturnId,
        cups: Int,
    ): CupReturnView = returnCups(ReturnCupsRequest(id, cupReturnId, ReturnedCups.create(cups)))

    // Rule: Refunding returned cups records a cup return, at the cup deposit of the stand

    @Test
    fun `should record 2 returned cups as a cup return of the event, at the cup deposit of the stand, for 2 euros`() {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val cupReturnId = aCupReturnId()

        // When
        villageFair.refund(cupReturnId, cups = 2)

        // Then
        assertThat(cupReturns)
            .hasOnlyCupReturn(cupReturnId)
            .ofEvent(villageFair.id)
            .ofCups(2)
            .atCupDepositOfCents(100)
            .refundingCents(200)
    }

    @Test
    fun `should refund each returned cup at the cup deposit of its stand, whatever that deposit`() {
        // Given a cup deposit of 0.50
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 50)
        val cupReturnId = aCupReturnId()

        // When
        val cupReturn = villageFair.refund(cupReturnId, cups = 3)

        // Then
        assertThat(cupReturn).isEqualTo(CupReturnView(id = cupReturnId.value, cups = 3, refundCents = 150))
        assertThat(cupReturns)
            .hasOnlyCupReturn(cupReturnId)
            .ofCups(3)
            .atCupDepositOfCents(50)
            .refundingCents(150)
    }

    @Test
    fun `should keep the time the cup return was recorded at`() {
        // Given 13/06/2027 at 18:05 in Paris
        val villageFair = givenTheVillageFairOpen()
        val cupReturnId = aCupReturnId()
        clock.setTo(Instant.parse("2027-06-13T16:05:00Z"))

        // When
        villageFair.refund(cupReturnId, cups = 1)

        // Then
        assertThat(cupReturns).hasOnlyCupReturn(cupReturnId).recordedAt(Instant.parse("2027-06-13T16:05:00Z"))
    }

    // Rule: Once the cup return is recorded, the volunteer reads what to give back

    @ParameterizedTest
    @CsvSource("1, 100", "3, 300")
    fun `should answer the cup return recorded with its id, its number of cups and the cup deposit of each to give back`(
        cups: Int,
        refundCents: Long,
    ) {
        // Given
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val cupReturnId = aCupReturnId()

        // When
        val cupReturn = villageFair.refund(cupReturnId, cups)

        // Then
        assertThat(cupReturn).isEqualTo(CupReturnView(id = cupReturnId.value, cups = cups, refundCents = refundCents))
    }

    // Rule: Returned cups are refunded in cash, however their deposit was paid

    @Test
    fun `should refund the cups of a sale paid by card, and leave that sale recorded as paid by card`() {
        // Given an order of 2 lemonades and 2 cups paid by card
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val saleId = SaleId(UUID.randomUUID())
        payAnOrderByCard(anOrderOf(villageFair.id, saleId, lemonadeId to 2, cups = 2))
        val cupReturnId = aCupReturnId()

        // When
        val cupReturn = villageFair.refund(cupReturnId, cups = 2)

        // Then
        assertThat(cupReturn).isEqualTo(CupReturnView(id = cupReturnId.value, cups = 2, refundCents = 200))
        assertThat(cupReturns).hasOnlyCupReturn(cupReturnId).ofCups(2).refundingCents(200)
        assertThat(sales)
            .hasOnlySale(saleId)
            .isNotCancelled()
            .paidBy(CARD)
            .withCups(2)
            .totalingCents(600)
    }

    // Rule: A cup return counts at least 1 cup

    @ParameterizedTest
    @ValueSource(ints = [0, -1])
    fun `should refuse a cup return below 1 cup as there are no cups to return`(cups: Int) {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        val refusal = refusalOf { villageFair.refund(aCupReturnId(), cups) }

        // Then
        refusal shouldBe NoCupsToReturn::class
        assertThat(cupReturns).hasNoCupReturn()
    }

    @Test
    fun `should refuse 0 returned cups as there are no cups to return, before the stand tells that it lends no cups`() {
        // Given
        val petanqueTournament = givenThePetanqueTournamentOpenLendingNoCups()

        // When
        val refusal = refusalOf { petanqueTournament.refund(aCupReturnId(), cups = 0) }

        // Then
        refusal shouldBe NoCupsToReturn::class
        assertThat(cupReturns).hasNoCupReturn()
    }

    // Rule: Only a stand that lends cups refunds returned cups

    @Test
    fun `should refuse returned cups at a stand that lends no cups`() {
        // Given
        val petanqueTournament = givenThePetanqueTournamentOpenLendingNoCups()

        // When
        val refusal = refusalOf { petanqueTournament.refund(aCupReturnId(), cups = 1) }

        // Then
        refusal shouldBe StandLendsNoCups::class
        assertThat(cupReturns).hasNoCupReturn()
    }

    // Rule: Returned cups are not checked against the cups the stand lent

    @Test
    fun `should record more returned cups than the sales of the event hold`() {
        // Given the sales of the village fair hold 2 cups in all
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        payAnOrderInCash(anOrderOf(villageFair.id, SaleId(UUID.randomUUID()), lemonadeId to 2, cups = 2))
        val cupReturnId = aCupReturnId()

        // When
        villageFair.refund(cupReturnId, cups = 3)

        // Then
        assertThat(cupReturns)
            .hasOnlyCupReturn(cupReturnId)
            .ofEvent(villageFair.id)
            .ofCups(3)
            .refundingCents(300)
    }

    // Rule: Refunding the same returned cups twice records one cup return

    @Test
    fun `should answer the cup return first recorded, and keep it alone at the time it was first recorded at, when refunded again`() {
        // Given 2 returned cups refunded, whose answer never reached the phone
        val villageFair = givenTheVillageFairOpen()
        val cupReturnId = aCupReturnId()
        val firstRecordedAt = clock.instant()
        val firstAnswer = villageFair.refund(cupReturnId, cups = 2)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val answer = villageFair.refund(cupReturnId, cups = 2)

        // Then
        assertThat(cupReturns)
            .hasOnlyCupReturn(cupReturnId)
            .ofEvent(villageFair.id)
            .ofCups(2)
            .refundingCents(200)
            .recordedAt(firstRecordedAt)
        assertThat(answer).isEqualTo(firstAnswer)
        assertThat(answer).isEqualTo(CupReturnView(id = cupReturnId.value, cups = 2, refundCents = 200))
    }

    @Test
    fun `should refuse another number of cups refunded under a cup return id already recorded, and keep the first cup return`() {
        // Given
        val villageFair = givenTheVillageFairOpen()
        val cupReturnId = aCupReturnId()
        val firstRecordedAt = clock.instant()
        villageFair.refund(cupReturnId, cups = 2)
        clock.advanceBy(Duration.ofSeconds(30))

        // When
        val refusal = refusalOf { villageFair.refund(cupReturnId, cups = 3) }

        // Then
        refusal shouldBe CupReturnAlreadyRecorded::class
        assertThat(cupReturns)
            .hasOnlyCupReturn(cupReturnId)
            .ofCups(2)
            .refundingCents(200)
            .recordedAt(firstRecordedAt)
    }

    @Test
    fun `should refuse returned cups refunded under a cup return id already recorded for another event, and keep it in its event`() {
        // Given the summer festival lends cups at the same cup deposit
        val villageFair = givenTheVillageFairOpen(cupDepositCents = 100)
        val summerFestival =
            events.saveWithItsStandOpen(
                villageFairInPreparation(name = "Summer festival", menu = menuOf(MenuItemId.generate() to lemonade), cupDepositCents = 100),
            )
        val cupReturnId = aCupReturnId()
        villageFair.refund(cupReturnId, cups = 2)

        // When
        val refusal = refusalOf { summerFestival.refund(cupReturnId, cups = 2) }

        // Then
        refusal shouldBe CupReturnAlreadyRecorded::class
        assertThat(cupReturns)
            .hasOnlyCupReturn(cupReturnId)
            .ofEvent(villageFair.id)
            .ofCups(2)
            .refundingCents(200)
    }

    // Rule: Several phones refund returned cups at once

    @Test
    fun `should record a cup return for each phone that refunds returned cups at the same time`() {
        // Given Léa's and Tom's phones, each with its own cup return id
        val villageFair = givenTheVillageFairOpen()
        val leasCupReturn = aCupReturnId()
        val tomsCupReturn = aCupReturnId()

        // When
        villageFair.refund(leasCupReturn, cups = 2)
        villageFair.refund(tomsCupReturn, cups = 1)

        // Then
        assertThat(cupReturns).hasCupReturnsOfCups(2, 1)
        assertThat(cupReturns).hasCupReturn(leasCupReturn).ofEvent(villageFair.id).ofCups(2)
        assertThat(cupReturns).hasCupReturn(tomsCupReturn).ofEvent(villageFair.id).ofCups(1)
    }

    // Cups are returned only while the stand is open

    @Test
    fun `should refuse to return cups for an event in preparation`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), cupDepositCents = 100)
        events.save(event)

        // When
        val refusal = refusalOf { returnCups(ReturnCupsRequest(event.id, aCupReturnId(), ReturnedCups.create(1))) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(cupReturns).hasNoCupReturn()
    }

    @Test
    fun `should refuse to return cups once the stand is closed, and record no cup return`() {
        // Given the returned cups are counted, then the organizer closes the stand
        val villageFair = givenTheVillageFairOpen()
        villageFair.closeTheStand(clock.instant()).also(events::save)

        // When
        val refusal = refusalOf { villageFair.refund(aCupReturnId(), cups = 2) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(cupReturns).hasNoCupReturn()
    }

    @Test
    fun `should refuse to return cups for an unknown event`() {
        // Given
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        // When
        val refusal = refusalOf { returnCups(ReturnCupsRequest(unknownEvent, aCupReturnId(), ReturnedCups.create(1))) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(cupReturns).hasNoCupReturn()
    }
}
