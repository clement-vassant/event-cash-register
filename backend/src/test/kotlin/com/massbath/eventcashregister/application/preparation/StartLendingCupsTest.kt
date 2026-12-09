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

class StartLendingCupsTest {
    private val events = InMemoryEventRepository()
    private val startLendingCups = StartLendingCups(events)

    private fun givenAnEventThatLendsNoCups(): EventInPreparation = villageFairInPreparation(cupDepositCents = 0).also(events::save)

    private fun givenAnEventWithACupDepositOf(cents: Long): EventInPreparation =
        villageFairInPreparation(cupDepositCents = cents).also(events::save)

    // Rule: A stand that starts lending cups starts at a cup deposit of 1,00 €, at once

    @Test
    fun `should lend cups at the starting cup deposit once the stand starts lending them`() {
        // Given
        val event = givenAnEventThatLendsNoCups()

        // When
        startLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).lendsCups().hasCupDepositOfCents(100)
    }

    @Test
    fun `should start again at the starting cup deposit when the stand lent cups at another one then stopped lending them`() {
        // Given
        val event = givenAnEventWithACupDepositOf(200)
        events.save(event.stopLendingCups())

        // When
        startLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).lendsCups().hasCupDepositOfCents(100)
    }

    @Test
    fun `should keep the cup deposit of a stand that already lends cups`() {
        // Given
        val event = givenAnEventWithACupDepositOf(200)

        // When
        startLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).lendsCups().hasCupDepositOfCents(200)
    }

    @Test
    fun `should count starting to lend cups as a change of the event`() {
        // Given
        val event = givenAnEventThatLendsNoCups()

        // When
        startLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasBeenChangedTimes(1)
    }

    @Test
    fun `should count starting to lend cups at a stand that already lends them as a change of the event`() {
        // Given
        val event = givenAnEventWithACupDepositOf(200)

        // When
        startLendingCups(ourAssociation, event.id)

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasBeenChangedTimes(1)
    }

    // Rule: Cup lending and the cup deposit can be set only while the event is in preparation

    @Test
    fun `should refuse to start lending cups once the stand is open and leave it lending none`() {
        // Given
        val openEvent =
            events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade), cupDepositCents = 0))

        // When
        val refusal = refusalOf { startLendingCups(ourAssociation, openEvent.id) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(openEvent).hasOpenEvent(openEvent.id).hasNoCupDeposit()
    }

    // Rule: The event is read first: a change to an unknown event is refused, whatever the input

    @Test
    fun `should refuse to start lending cups at the stand of an unknown event`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { startLendingCups(ourAssociation, unknownEvent) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    // Common behaviours of an organizer write

    @Test
    fun `should refuse to start lending cups when another organizer changed the event meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this change
        val event = givenAnEventThatLendsNoCups()
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { StartLendingCups(changedMeanwhile)(ourAssociation, event.id) }

        // Then the change of the other organizer is kept, and the stand still lends no cups
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(crepeId))
            .hasNoCupDeposit()
    }

    @Test
    fun `should refuse to start lending cups at the stand of an event of another association as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(association = anotherAssociation, cupDepositCents = 0).also(events::save)

        // When
        val refusal = refusalOf { startLendingCups(ourAssociation, theirEvent.id) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }
}
