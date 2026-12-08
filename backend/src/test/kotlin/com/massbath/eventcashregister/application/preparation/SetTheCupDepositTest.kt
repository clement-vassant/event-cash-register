package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.error.NegativeCupDeposit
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

    private fun givenAnEventInPreparation(cupDepositCents: Long): EventInPreparation =
        villageFairInPreparation(cupDepositCents = cupDepositCents).also(events::save)

    private fun cupDepositOf(
        event: EventInPreparation,
        cents: Long,
    ) = SetTheCupDepositRequest(event.id, Money.ofCents(cents))

    @Test
    fun `should lend cups once a cup deposit is set on an event that did not lend them`() {
        // Given
        val event = givenAnEventInPreparation(cupDepositCents = 0)

        // When
        setTheCupDeposit(ourAssociation, cupDepositOf(event, 100))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(100).lendsCups()
    }

    @Test
    fun `should replace the cup deposit with the new amount`() {
        // Given
        val event = givenAnEventInPreparation(cupDepositCents = 100)

        // When
        setTheCupDeposit(ourAssociation, cupDepositOf(event, 200))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(200).lendsCups()
    }

    @Test
    fun `should stop lending cups when the cup deposit is set to 0`() {
        // Given
        val event = givenAnEventInPreparation(cupDepositCents = 100)

        // When
        setTheCupDeposit(ourAssociation, cupDepositOf(event, 0))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(0).doesNotLendCups()
    }

    @Test
    fun `should lend cups for a cup deposit of a single cent`() {
        val event = givenAnEventInPreparation(cupDepositCents = 0)

        setTheCupDeposit(ourAssociation, cupDepositOf(event, 1))

        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(1).lendsCups()
    }

    @Test
    fun `should count setting the same cup deposit again as a change of the event`() {
        // Given
        val event = givenAnEventInPreparation(cupDepositCents = 100)

        // When
        setTheCupDeposit(ourAssociation, cupDepositOf(event, 100))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasCupDepositOfCents(100).hasBeenChangedTimes(1)
    }

    @ParameterizedTest
    @ValueSource(longs = [-1, -100])
    fun `should refuse a negative cup deposit and keep the previous one`(cupDepositCents: Long) {
        // Given
        val event = givenAnEventInPreparation(cupDepositCents = 100)

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, cupDepositOf(event, cupDepositCents)) }

        // Then
        refusal shouldBe NegativeCupDeposit::class
        assertThat(events).hasEventUnchanged(event)
    }

    @Test
    fun `should refuse to set the cup deposit of an unknown event`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { setTheCupDeposit(ourAssociation, SetTheCupDepositRequest(unknownEvent, Money.ofCents(100))) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse a negative cup deposit of an unknown event as an unknown event`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { setTheCupDeposit(ourAssociation, SetTheCupDepositRequest(unknownEvent, Money.ofCents(-100))) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse to set the cup deposit when another organizer changed the event meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this cup deposit
        val event = givenAnEventInPreparation(cupDepositCents = 0)
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { SetTheCupDeposit(changedMeanwhile)(ourAssociation, cupDepositOf(event, 100)) }

        // Then the change of the other organizer is kept, and the stand still does not lend cups
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(crepeId))
            .hasCupDepositOfCents(0)
            .doesNotLendCups()
    }

    @Test
    fun `should refuse to set the cup deposit of an event of another association as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(association = anotherAssociation, cupDepositCents = 0).also(events::save)

        // When
        val refusal = refusalOf { setTheCupDeposit(ourAssociation, cupDepositOf(theirEvent, 100)) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }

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
}
