package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository
import com.massbath.eventcashregister.domain.cupreturn.CupReturns
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.assertThatFound
import org.junit.jupiter.api.Test
import java.time.Instant
import java.util.UUID
import java.util.concurrent.Callable
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.assertj.core.api.Assertions.assertThat as assertThatObject

/** Behaviour every CupReturnRepository adapter must honour, played against the in-memory fake and the jOOQ adapter. */
interface CupReturnRepositoryContract {
    val events: EventRepository
    val cupReturns: CupReturnRepository

    /** The cup returns recorded for [event], read back from where the adapter keeps them. */
    fun recordedCupReturnsOf(event: EventId): List<CupReturn>

    // A cup return belongs to an event that exists: the database refers to it.
    private fun givenAnOpenEvent(): EventId =
        events
            .saveWithItsStandOpen(
                villageFairInPreparation(name = "Village fair", menu = menuOf(MenuItemId.generate() to lemonade), cupDepositCents = 100),
            ).id

    // Built as it is read back: the contract proves what the adapter stores, not the rules of the stand that returns cups.
    private fun aCupReturn(
        event: EventId,
        id: CupReturnId = CupReturnId(UUID.randomUUID()),
        cups: Int = 2,
        cupDepositCents: Long = 100,
        returnedAt: Instant = Instant.parse("2027-06-13T16:05:00Z"),
    ): CupReturn =
        CupReturn.hydrate(
            id = id,
            eventId = event,
            cups = ReturnedCups.hydrate(cups),
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents)),
            returnedAt = returnedAt,
        )

    @Test
    fun `should record a cup return and read it back whole`() {
        // Given
        val event = givenAnOpenEvent()
        val cupReturn = aCupReturn(event, cups = 3, cupDepositCents = 50, returnedAt = Instant.parse("2027-06-13T16:05:00Z"))

        // When
        cupReturns.save(cupReturn)

        // Then
        assertThat(recordedCupReturnsOf(event))
            .hasOnlyCupReturn(cupReturn.id)
            .ofEvent(event)
            .ofCups(3)
            .atCupDepositOfCents(50)
            .refundingCents(150)
            .recordedAt(Instant.parse("2027-06-13T16:05:00Z"))
    }

    @Test
    fun `should record the same cup return saved twice only once`() {
        // Given
        val event = givenAnOpenEvent()
        val cupReturn = aCupReturn(event, cups = 2)
        cupReturns.save(cupReturn)

        // When
        cupReturns.save(cupReturn)

        // Then
        assertThat(recordedCupReturnsOf(event)).hasOnlyCupReturn(cupReturn.id).ofCups(2).refundingCents(200)
    }

    @Test
    fun `should keep the time a cup return was first recorded at when it is saved again later`() {
        // Given
        val event = givenAnOpenEvent()
        val cupReturnId = CupReturnId(UUID.randomUUID())
        cupReturns.save(aCupReturn(event, cupReturnId, returnedAt = Instant.parse("2027-06-13T16:05:00Z")))

        // When
        cupReturns.save(aCupReturn(event, cupReturnId, returnedAt = Instant.parse("2027-06-13T16:05:30Z")))

        // Then
        assertThat(recordedCupReturnsOf(event)).hasOnlyCupReturn(cupReturnId).recordedAt(Instant.parse("2027-06-13T16:05:00Z"))
    }

    @Test
    fun `should leave the first cup return untouched when other returned cups are saved under a cup return id already recorded`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val cupReturnId = CupReturnId(UUID.randomUUID())
        cupReturns.save(aCupReturn(villageFair, cupReturnId, cups = 2, cupDepositCents = 100))

        // When
        cupReturns.save(aCupReturn(summerFestival, cupReturnId, cups = 3, cupDepositCents = 50))

        // Then
        assertThat(recordedCupReturnsOf(villageFair))
            .hasOnlyCupReturn(cupReturnId)
            .ofEvent(villageFair)
            .ofCups(2)
            .atCupDepositOfCents(100)
            .refundingCents(200)
        assertThat(recordedCupReturnsOf(summerFestival)).hasNoCupReturn()
    }

    @Test
    fun `should record the same cup return saved twice at once only once, without error`() {
        // Given
        val event = givenAnOpenEvent()
        val cupReturn = aCupReturn(event, cups = 2)
        val start = CountDownLatch(1)
        val executor = Executors.newFixedThreadPool(2)

        // When
        val saves =
            List(2) {
                executor.submit(
                    Callable {
                        start.await()
                        cupReturns.save(cupReturn)
                    },
                )
            }
        start.countDown()
        saves.forEach { it.get(10, TimeUnit.SECONDS) }
        executor.shutdown()

        // Then
        assertThat(recordedCupReturnsOf(event)).hasOnlyCupReturn(cupReturn.id).ofCups(2)
    }

    @Test
    fun `should record two cup returns of the same event`() {
        // Given
        val event = givenAnOpenEvent()
        val leasCupReturn = aCupReturn(event, cups = 2)
        val tomsCupReturn = aCupReturn(event, cups = 1)

        // When
        cupReturns.save(leasCupReturn)
        cupReturns.save(tomsCupReturn)

        // Then
        assertThat(recordedCupReturnsOf(event)).hasCupReturnsOfCups(2, 1)
    }

    @Test
    fun `should find a recorded cup return under its id, whole`() {
        // Given
        val event = givenAnOpenEvent()
        val cupReturn = aCupReturn(event, cups = 3, cupDepositCents = 50, returnedAt = Instant.parse("2027-06-13T16:05:00Z"))
        cupReturns.save(cupReturn)

        // When
        val found = cupReturns.find(cupReturn.id)

        // Then
        assertThatFound(found)
            .isTheCupReturn(cupReturn.id)
            .ofEvent(event)
            .ofCups(3)
            .atCupDepositOfCents(50)
            .refundingCents(150)
            .recordedAt(Instant.parse("2027-06-13T16:05:00Z"))
    }

    @Test
    fun `should find no cup return under an id that was never recorded`() {
        // Given
        val event = givenAnOpenEvent()
        cupReturns.save(aCupReturn(event))

        // When
        val found = cupReturns.find(CupReturnId(UUID.randomUUID()))

        // Then
        assertThatFound(found).isNoCupReturn()
    }

    @Test
    fun `should find a cup return under its id alone, whatever the event it was recorded for`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val villageFairCupReturn = aCupReturn(villageFair, cups = 2)
        val summerFestivalCupReturn = aCupReturn(summerFestival, cups = 1)
        cupReturns.save(villageFairCupReturn)
        cupReturns.save(summerFestivalCupReturn)

        // When
        val found = cupReturns.find(summerFestivalCupReturn.id)

        // Then
        assertThatFound(found).isTheCupReturn(summerFestivalCupReturn.id).ofEvent(summerFestival).ofCups(1)
    }

    @Test
    fun `should read every cup return of an event, whole`() {
        // Given
        val event = givenAnOpenEvent()
        val first = aCupReturn(event, cups = 2, returnedAt = Instant.parse("2027-06-13T16:05:00Z"))
        val second = aCupReturn(event, cups = 3, cupDepositCents = 50, returnedAt = Instant.parse("2027-06-13T17:20:00Z"))
        cupReturns.save(first)
        cupReturns.save(second)

        // When
        val all = cupReturns.allOf(event)

        // Then
        assertThatObject(all).isEqualTo(CupReturns.hydrate(listOf(first, second)))
    }

    @Test
    fun `should read none of the cup returns of another event`() {
        // Given
        val villageFair = givenAnOpenEvent()
        val summerFestival = givenAnOpenEvent()
        val villageFairCupReturn = aCupReturn(villageFair)
        cupReturns.save(villageFairCupReturn)
        cupReturns.save(aCupReturn(summerFestival))

        // When
        val all = cupReturns.allOf(villageFair)

        // Then
        assertThatObject(all).isEqualTo(CupReturns.hydrate(listOf(villageFairCupReturn)))
    }

    @Test
    fun `should read no cup return of an event whose cups never came back`() {
        val event = givenAnOpenEvent()

        assertThatObject(cupReturns.allOf(event)).isEqualTo(CupReturns.hydrate(emptyList()))
    }
}
