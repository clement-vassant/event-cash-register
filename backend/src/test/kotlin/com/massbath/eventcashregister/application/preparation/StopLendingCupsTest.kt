package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class StopLendingCupsTest {
    private val events = InMemoryEventRepository()
    private val stopLendingCups = StopLendingCups(events)

    private fun givenAnEventThatLendsNoCups(): EventInPreparation = villageFairInPreparation(cupDepositCents = 0).also(events::save)

    private fun givenAnEventWithACupDepositOf(cents: Long): EventInPreparation =
        villageFairInPreparation(cupDepositCents = cents).also(events::save)

    // Rule: A stand that stops lending cups has no cup deposit any more, at once

    @Test
    fun `should leave the stand without a cup deposit once it stops lending cups`() {
        // Given
        val event = givenAnEventWithACupDepositOf(200)

        // When
        stopLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).doesNotLendCups().hasNoCupDeposit()
    }

    @Test
    fun `should leave a stand that already lends no cups without a cup deposit`() {
        // Given
        val event = givenAnEventThatLendsNoCups()

        // When
        stopLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).doesNotLendCups().hasNoCupDeposit()
    }

    @Test
    fun `should count stopping to lend cups as a change of the event`() {
        // Given
        val event = givenAnEventWithACupDepositOf(200)

        // When
        stopLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasBeenChangedTimes(1)
    }

    @Test
    fun `should count stopping to lend cups at a stand that already lends none as a change of the event`() {
        // Given
        val event = givenAnEventThatLendsNoCups()

        // When
        stopLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasBeenChangedTimes(1)
    }

    // Rule: Cup lending and the cup deposit can be set only while the event is in preparation

    @Test
    fun `should refuse to stop lending cups once the stand is open and keep its cup deposit`() {
        // Given
        val openEvent =
            events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade), cupDepositCents = 100))

        // When
        val refusal = refusalOf { stopLendingCups(ourAssociation, openEvent.id) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events)
            .hasEventUnchanged(openEvent)
            .hasOpenEvent(openEvent.id)
            .lendsCups()
            .hasCupDepositOfCents(100)
    }

    // Rule: The event is read first: a change to an unknown event is refused, whatever the input

    @Test
    fun `should refuse to stop lending cups at the stand of an unknown event`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { stopLendingCups(ourAssociation, unknownEvent) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    // Common behaviours of an organizer write

    @Test
    fun `should refuse to stop lending cups when another organizer changed the event meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this change
        val event = givenAnEventWithACupDepositOf(200)
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { StopLendingCups(changedMeanwhile)(ourAssociation, event.id) }

        // Then the change of the other organizer is kept, and the stand still lends cups at 2,00 €
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(crepeId))
            .lendsCups()
            .hasCupDepositOfCents(200)
    }

    @Test
    fun `should refuse to stop lending cups at the stand of an event of another association as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(association = anotherAssociation, cupDepositCents = 200).also(events::save)

        // When
        val refusal = refusalOf { stopLendingCups(ourAssociation, theirEvent.id) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }
}
