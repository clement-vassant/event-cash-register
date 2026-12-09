package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventLendsNoCups
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.error.InvalidCupDeposit
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.util.UUID

class SetTheCupDepositTest {
    private val events = InMemoryEventRepository()
    private val setTheCupDeposit = SetTheCupDeposit(events)

    private fun givenAnEventWithACupDepositOf(cents: Long): EventInPreparation =
        villageFairInPreparation(cupDepositCents = cents).also(events::save)

    private fun givenAnEventThatLendsNoCups(): EventInPreparation = villageFairInPreparation(cupDepositCents = 0).also(events::save)

    private fun cupDepositOf(
        event: EventInPreparation,
        cents: Long,
    ) = SetTheCupDepositRequest(event.id, Money.ofCents(cents))

    // Rule: Setting the cup deposit replaces it, whatever its previous amount

    @Test
    fun `should replace the cup deposit with the new amount`() {
        // Given
        val event = givenAnEventWithACupDepositOf(100)

        // When
        setTheCupDeposit(ourAssociation, cupDepositOf(event, 200))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(200).lendsCups()
    }

    @Test
    fun `should count setting the same cup deposit again as a change of the event`() {
        // Given
        val event = givenAnEventWithACupDepositOf(100)

        // When
        setTheCupDeposit(ourAssociation, cupDepositOf(event, 100))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(100).hasBeenChangedTimes(1)
    }

    // Rule: The cup deposit is strictly above 0

    @Test
    fun `should accept a cup deposit of a single cent`() {
        val event = givenAnEventWithACupDepositOf(100)

        setTheCupDeposit(ourAssociation, cupDepositOf(event, 1))

        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(1).lendsCups()
    }

    @ParameterizedTest
    @ValueSource(longs = [0, -1, -100])
    fun `should refuse a cup deposit of 0 or less as invalid and keep the previous one`(cupDepositCents: Long) {
        // Given
        val event = givenAnEventWithACupDepositOf(100)

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, cupDepositOf(event, cupDepositCents)) }

        // Then
        refusal shouldBe InvalidCupDeposit::class
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id).hasCupDepositOfCents(100)
    }

    // Rule: The cup deposit is set only at a stand that lends cups

    @Test
    fun `should refuse to set the cup deposit of a stand that stopped lending cups and leave it without a cup deposit`() {
        // Given
        val lendingNoCups = givenAnEventWithACupDepositOf(100).stopLendingCups().also(events::save)

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, cupDepositOf(lendingNoCups, 200)) }

        // Then
        refusal shouldBe EventLendsNoCups::class
        assertThat(events).hasEventUnchanged(lendingNoCups).hasEventInPreparation(lendingNoCups.id).hasNoCupDeposit()
    }

    @ParameterizedTest
    @ValueSource(longs = [0, -100])
    fun `should refuse an invalid cup deposit at a stand that lends no cups as lending no cups, not as invalid`(cupDepositCents: Long) {
        // Given
        val event = givenAnEventThatLendsNoCups()

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, cupDepositOf(event, cupDepositCents)) }

        // Then
        refusal shouldBe EventLendsNoCups::class
        assertThat(events).hasEventUnchanged(event)
    }

    // Rule: Cup lending and the cup deposit can be set only while the event is in preparation

    @Test
    fun `should refuse to set the cup deposit once the stand is open and keep the previous one`() {
        // Given
        val openEvent =
            events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade), cupDepositCents = 100))

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, SetTheCupDepositRequest(openEvent.id, Money.ofCents(200))) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(openEvent)
    }

    // Rule: The event is read first: a change to an unknown event is refused, whatever the input

    @Test
    fun `should refuse to set the cup deposit of an unknown event`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { setTheCupDeposit(ourAssociation, SetTheCupDepositRequest(unknownEvent, Money.ofCents(100))) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse an invalid cup deposit of an unknown event as an unknown event, not as invalid`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { setTheCupDeposit(ourAssociation, SetTheCupDepositRequest(unknownEvent, Money.ofCents(0))) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    // Common behaviours of an organizer write

    @Test
    fun `should refuse to set the cup deposit when another organizer changed the event meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this cup deposit
        val event = givenAnEventWithACupDepositOf(100)
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { SetTheCupDeposit(changedMeanwhile)(ourAssociation, cupDepositOf(event, 200)) }

        // Then the change of the other organizer is kept, and the cup deposit is still 1,00 €
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(crepeId))
            .hasCupDepositOfCents(100)
    }

    @Test
    fun `should refuse to set the cup deposit of an event of another association as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(association = anotherAssociation, cupDepositCents = 100).also(events::save)

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, cupDepositOf(theirEvent, 200)) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }
}
