package com.massbath.eventcashregister.infrastructure.persistence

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
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleLine
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.sale.Sales
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.assertThatFound
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.assertj.core.api.Assertions.assertThat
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
    ): Sale =
        Sale.hydrate(
            id = id,
            eventId = event,
            lines = lines,
            cups = CupCount.create(cups),
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents)),
            paymentMethod = paymentMethod,
            paidAt = paidAt,
            cancelledAt = null,
        )

    // Built as it is read back, not through cancel(): the contract proves what the adapter stores, not the rule of the cancellation.
    private fun Sale.storedCancelledAt(cancelledAt: Instant): Sale =
        Sale.hydrate(id, eventId, lines, cups, cupDeposit, paymentMethod, paidAt, cancelledAt)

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
    fun `should leave the first sale untouched when another payment is saved under a sale id already recorded`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val saleId = SaleId(UUID.randomUUID())
        sales.save(
            aSale(
                villageFair,
                saleId,
                lines = listOf(line("Lemonade 25 cl", 200, 2)),
                cups = 0,
                paymentMethod = PaymentMethod.CASH,
                paidAt = Instant.parse("2027-06-13T13:42:00Z"),
            ),
        )

        // When
        sales.save(
            aSale(
                summerFestival,
                saleId,
                lines = listOf(line("Crêpe", 250, 1)),
                cups = 1,
                paymentMethod = PaymentMethod.CARD,
                paidAt = Instant.parse("2027-06-13T13:42:30Z"),
            ),
        )

        // Then
        assertThat(recordedSalesOf(villageFair))
            .hasOnlySale(saleId)
            .isNotCancelled()
            .ofEvent(villageFair)
            .paidBy(PaymentMethod.CASH)
            .holdsLinesInOrder("Lemonade 25 cl")
            .holds("Lemonade 25 cl", priceCents = 200, quantity = 2)
            .withCups(0)
            .totalingCents(400)
            .paidAt(Instant.parse("2027-06-13T13:42:00Z"))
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
    fun `should find a paid sale under its id, not cancelled`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event, paymentMethod = PaymentMethod.CARD)
        sales.save(sale)

        // When
        val found = sales.find(sale.id)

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
        sales.save(sale.storedCancelledAt(Instant.parse("2027-06-13T13:44:00Z")))

        // Then
        assertThatFound(sales.find(sale.id))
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
        sales.save(sale.storedCancelledAt(Instant.parse("2027-06-13T13:44:00Z")))

        // When
        sales.save(sale.storedCancelledAt(Instant.parse("2027-06-13T13:45:00Z")))

        // Then
        assertThat(recordedSalesOf(event)).hasOnlySale(sale.id).cancelledAt(Instant.parse("2027-06-13T13:44:00Z"))
    }

    @Test
    fun `should leave a cancelled sale cancelled, with its times, when a paid sale is saved under its id`() {
        // Given
        val event = givenAnOpenEvent()
        val sale = aSale(event, paidAt = Instant.parse("2027-06-13T13:42:00Z"))
        sales.save(sale)
        sales.save(sale.storedCancelledAt(Instant.parse("2027-06-13T13:44:00Z")))

        // When
        sales.save(aSale(event, sale.id, paidAt = Instant.parse("2027-06-13T13:46:00Z")))

        // Then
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
        val found = sales.find(SaleId(UUID.randomUUID()))

        // Then
        assertThatFound(found).isNoSale()
    }

    @Test
    fun `should find a sale under its id alone, whatever the event it was recorded for`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val villageFairSale = aSale(villageFair)
        val summerFestivalSale = aSale(summerFestival)
        sales.save(villageFairSale)
        sales.save(summerFestivalSale)

        // When
        val found = sales.find(summerFestivalSale.id)

        // Then
        assertThatFound(found).isTheSale(summerFestivalSale.id).ofEvent(summerFestival)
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

    @Test
    fun `should read every sale of an event, paid and cancelled, whole, in the order they were paid`() {
        // Given
        val event = givenAnOpenEvent()
        val cancelled = aSale(event, paymentMethod = PaymentMethod.CARD, paidAt = Instant.parse("2027-06-13T13:42:00Z"))
        sales.save(cancelled)
        sales.save(cancelled.storedCancelledAt(Instant.parse("2027-06-13T13:44:00Z")))
        val paid = aSale(event, lines = listOf(line("Crêpe", 250, 3)), cups = 0, paidAt = Instant.parse("2027-06-13T13:50:00Z"))
        sales.save(paid)

        // When
        val all = sales.allOf(event)

        // Then
        assertThat(all).isEqualTo(Sales.hydrate(listOf(cancelled.storedCancelledAt(Instant.parse("2027-06-13T13:44:00Z")), paid)))
    }

    @Test
    fun `should read none of the sales of another event`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val villageFairSale = aSale(villageFair)
        sales.save(villageFairSale)
        sales.save(aSale(summerFestival))

        // When
        val all = sales.allOf(villageFair)

        // Then
        assertThat(all).isEqualTo(Sales.hydrate(listOf(villageFairSale)))
    }

    @Test
    fun `should read no sale of an event that sold nothing`() {
        val event = givenAnOpenEvent()

        assertThat(sales.allOf(event)).isEqualTo(Sales.hydrate(emptyList()))
    }
}
