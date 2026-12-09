package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.error.SaleAlreadyRecorded
import com.massbath.eventcashregister.domain.error.SaleCancelled
import com.massbath.eventcashregister.domain.error.SaleNotFound
import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.event.Quantity
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleLine
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.assertThatFound
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.time.Instant
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** Behaviour every SaleRepository adapter must honour, played against the in-memory fake and the jOOQ adapter. */
interface SaleRepositoryContract {
    val events: EventRepository
    val sales: SaleRepository

    /** The sales recorded for [event], read back from where the adapter keeps them. */
    fun recordedSalesOf(event: EventId): List<Sale>

    // A sale belongs to an event that exists: the database refers to it.
    private fun givenAnOpenEvent(): EventId =
        events
            .saveWithItsStandOpen(villageFairInPreparation(name = "Village fair", menu = menuOf(MenuItemId.generate() to lemonade)))
            .id

    private fun line(
        name: String,
        priceCents: Long,
        quantity: Int,
    ): SaleLine = SaleLine(MenuItemName.hydrate(name), Price.hydrate(Money.ofCents(priceCents)), Quantity.create(quantity))

    private fun aSale(
        event: EventId,
        id: SaleId = SaleId(UUID.randomUUID()),
        lines: List<SaleLine> = listOf(line("Lemonade 25 cl", 200, 2), line("Crêpe", 250, 1)),
        cups: Int = 2,
        cupDepositCents: Long = 100,
        paymentMethod: PaymentMethod = PaymentMethod.CASH,
        paidAt: Instant = Instant.parse("2027-06-13T13:42:00Z"),
    ): PaidSale =
        PaidSale.hydrate(
            id = id,
            eventId = event,
            lines = lines,
            cups = CupCount.create(cups),
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents)),
            paymentMethod = paymentMethod,
            paidAt = paidAt,
        )

    @Test
    fun `should record a sale and read it back whole, its lines in order`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event, cups = 2, cupDepositCents = 100, paymentMethod = PaymentMethod.CARD)

        // When
        sales.save(sale)

        // Then
        assertThat(recordedSalesOf(event))
            .hasOnlySale(sale.id)
            .ofEvent(event)
            .paidBy(PaymentMethod.CARD)
            .holdsLinesInOrder("Lemonade 25 cl", "Crêpe")
            .holds("Lemonade 25 cl", priceCents = 200, quantity = 2)
            .holds("Crêpe", priceCents = 250, quantity = 1)
            .withCups(2)
            .atCupDepositOfCents(100)
            .totalingCents(850)
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
    }

    @Test
    fun `should record a sale of cups without any item`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event, lines = emptyList(), cups = 1, cupDepositCents = 100)

        // When
        sales.save(sale)

        // Then
        assertThat(recordedSalesOf(event))
            .hasOnlySale(sale.id)
            .holdsNoItem()
            .withCups(1)
            .totalingCents(100)
    }

    @Test
    fun `should record the same sale saved twice only once, at the time it was first paid`() {
        // Given
        val event = givenAnOpenEvent()
        val saleId = SaleId(UUID.randomUUID())
        sales.save(aSale(event, saleId, paidAt = Instant.parse("2027-06-13T13:42:00Z")))

        // When
        sales.save(aSale(event, saleId, paidAt = Instant.parse("2027-06-13T13:42:30Z")))

        // Then
        assertThat(recordedSalesOf(event)).hasOnlySale(saleId).paidAt(Instant.parse("2027-06-13T13:42:00Z"))
    }

    @Test
    fun `should refuse another order saved under a sale id already recorded, and keep the first sale`() {
        // Given
        val event = givenAnOpenEvent()
        val saleId = SaleId(UUID.randomUUID())
        sales.save(aSale(event, saleId, lines = listOf(line("Lemonade 25 cl", 200, 2)), cups = 0))

        // When
        val refusal = refusalOf { sales.save(aSale(event, saleId, lines = listOf(line("Crêpe", 250, 1)), cups = 0)) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(recordedSalesOf(event)).hasOnlySale(saleId).holdsLinesInOrder("Lemonade 25 cl").totalingCents(400)
    }

    @Test
    fun `should refuse the same order saved under a sale id already recorded with another payment method`() {
        // Given
        val event = givenAnOpenEvent()
        val saleId = SaleId(UUID.randomUUID())
        sales.save(aSale(event, saleId, paymentMethod = PaymentMethod.CASH))

        // When
        val refusal = refusalOf { sales.save(aSale(event, saleId, paymentMethod = PaymentMethod.CARD)) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(recordedSalesOf(event)).hasOnlySale(saleId).paidBy(PaymentMethod.CASH)
    }

    @Test
    fun `should refuse the same order saved under a sale id already recorded for another event`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val saleId = SaleId(UUID.randomUUID())
        sales.save(aSale(villageFair, saleId))

        // When
        val refusal = refusalOf { sales.save(aSale(summerFestival, saleId)) }

        // Then
        refusal shouldBe SaleAlreadyRecorded::class
        assertThat(recordedSalesOf(villageFair)).hasOnlySale(saleId).ofEvent(villageFair).totalingCents(850)
        assertThat(recordedSalesOf(summerFestival)).hasNoSale()
    }

    @Test
    fun `should record the same sale saved twice at once only once, without error`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event)
        val start = CountDownLatch(1)
        val executor = Executors.newFixedThreadPool(2)

        // When
        val saves =
            List(2) {
                executor.submit(
                    Callable {
                        start.await()
                        sales.save(sale)
                    },
                )
            }
        start.countDown()
        saves.forEach { it.get(10, TimeUnit.SECONDS) }
        executor.shutdown()

        // Then
        assertThat(recordedSalesOf(event)).hasOnlySale(sale.id).totalingCents(850)
    }

    @Test
    fun `should record two sales of the same event`() {
        // Given
        val event = givenAnOpenEvent()
        val leasSale = aSale(event, lines = listOf(line("Lemonade 25 cl", 200, 2)), cups = 0)
        val tomsSale = aSale(event, lines = listOf(line("Crêpe", 250, 1)), cups = 0)

        // When
        sales.save(leasSale)
        sales.save(tomsSale)

        // Then
        assertThat(recordedSalesOf(event)).hasSalesTotalingCents(400, 250)
    }

    @Test
    fun `should find a paid sale of the event, not cancelled`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event, paymentMethod = PaymentMethod.CARD)
        sales.save(sale)

        // When
        val found = sales.find(event, sale.id)

        // Then
        assertThatFound(found)
            .isTheSale(sale.id)
            .isNotCancelled()
            .ofEvent(event)
            .paidBy(PaymentMethod.CARD)
            .holdsLinesInOrder("Lemonade 25 cl", "Crêpe")
            .totalingCents(850)
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
    }

    @Test
    fun `should record a cancelled sale and read it back whole, with the times it was paid and cancelled at`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event, cups = 2, cupDepositCents = 100, paidAt = Instant.parse("2027-06-13T13:42:00Z"))
        sales.save(sale)

        // When
        sales.save(CancelledSale.hydrate(sale, cancelledAt = Instant.parse("2027-06-13T13:44:00Z")))

        // Then
        assertThatFound(sales.find(event, sale.id))
            .isTheSale(sale.id)
            .isCancelled()
            .cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
            .ofEvent(event)
            .paidBy(PaymentMethod.CASH)
            .holdsLinesInOrder("Lemonade 25 cl", "Crêpe")
            .holds("Lemonade 25 cl", priceCents = 200, quantity = 2)
            .holds("Crêpe", priceCents = 250, quantity = 1)
            .withCups(2)
            .atCupDepositOfCents(100)
            .totalingCents(850)
        assertThat(recordedSalesOf(event)).hasCancelledSale(sale.id).cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
    }

    @Test
    fun `should keep the time a sale was first cancelled at when it is saved cancelled again`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event)
        sales.save(sale)
        sales.save(CancelledSale.hydrate(sale, cancelledAt = Instant.parse("2027-06-13T13:44:00Z")))

        // When
        sales.save(CancelledSale.hydrate(sale, cancelledAt = Instant.parse("2027-06-13T13:45:00Z")))

        // Then
        assertThat(recordedSalesOf(event)).hasOnlySale(sale.id).cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
    }

    @Test
    fun `should refuse the same payment saved under the id of a cancelled sale, and keep the sale cancelled`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event)
        sales.save(sale)
        sales.save(CancelledSale.hydrate(sale, cancelledAt = Instant.parse("2027-06-13T13:44:00Z")))

        // When
        val refusal = refusalOf { sales.save(aSale(event, sale.id, paidAt = Instant.parse("2027-06-13T13:46:00Z"))) }

        // Then
        refusal shouldBe SaleCancelled::class
        assertThat(recordedSalesOf(event))
            .hasOnlySale(sale.id)
            .cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
    }

    @Test
    fun `should find no sale under an id that was never recorded`() {
        // Given
        val event = givenAnOpenEvent()
        sales.save(aSale(event))

        // When
        val found = sales.find(event, SaleId(UUID.randomUUID()))

        // Then
        assertThatFound(found).isNoSale()
    }

    @Test
    fun `should find no sale of another event`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val summerFestivalSale = aSale(summerFestival)
        sales.save(summerFestivalSale)

        // When
        val found = sales.find(villageFair, summerFestivalSale.id)

        // Then
        assertThatFound(found).isNoSale()
    }

    @Test
    fun `should get a recorded sale of the event`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event)
        sales.save(sale)

        // When
        val got = sales.get(event, sale.id)

        // Then
        assertThatFound(got).isTheSale(sale.id).isNotCancelled().totalingCents(850)
    }

    @Test
    fun `should refuse to get a sale that was never recorded`() {
        // Given
        val event = givenAnOpenEvent()

        // When
        val refusal = refusalOf { sales.get(event, SaleId(UUID.randomUUID())) }

        // Then
        refusal shouldBe SaleNotFound::class
    }

    @Test
    fun `should refuse to get a sale of another event`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val summerFestivalSale = aSale(summerFestival)
        sales.save(summerFestivalSale)

        // When
        val refusal = refusalOf { sales.get(villageFair, summerFestivalSale.id) }

        // Then
        refusal shouldBe SaleNotFound::class
    }
}
