package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

class CloseTheStandTest {
    private val events = InMemoryEventRepository()
    private val clock = TestClock()
    private val closeTheStand = CloseTheStand(events, clock)

    // « Lemonade 25 cl » at 2.00, then « Crêpe » at 2.50
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()
    private val crepe = menuItem("Crêpe", Category.FOOD, priceCents = 250)

    private fun givenTheVillageFairOpen(): OpenEvent =
        events.saveWithItsStandOpen(
            villageFairInPreparation(name = "Village fair", menu = menuOf(lemonadeId to lemonade, crepeId to crepe), cupDepositCents = 100),
        )

    // Rule: Closing the stand makes the event closed, as it was served

    @Test
    fun `should close the stand of an open event, even one that sold nothing`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        closeTheStand(ourAssociation, villageFair.id)

        // Then
        assertThat(events).hasClosedEvent(villageFair.id)
    }

    @Test
    fun `should keep the menu in order, its prices and the cup deposit of the event once its stand is closed`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        closeTheStand(ourAssociation, villageFair.id)

        // Then
        assertThat(events)
            .hasClosedEvent(villageFair.id)
            .hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
            .hasCupDepositOfCents(100)
        assertThat(events)
            .hasClosedEvent(villageFair.id)
            .hasMenuItem(crepeId)
            .named("Crêpe")
            .pricedAtCents(250)
    }

    @Test
    fun `should keep the name, the date, the cash float and the volunteer access code of the event once its stand is closed`() {
        // Given
        val villageFair =
            events.saveWithItsStandOpen(
                villageFairInPreparation(
                    name = "Village fair",
                    date = LocalDate.of(2027, 6, 13),
                    cashFloatCents = 5_000,
                    volunteerAccessCode = "4821",
                    menu = menuOf(lemonadeId to lemonade),
                ),
            )

        // When
        closeTheStand(ourAssociation, villageFair.id)

        // Then
        assertThat(events)
            .hasClosedEvent(villageFair.id)
            .belongsTo(ourAssociation)
            .isNamed("Village fair")
            .isOn(LocalDate.of(2027, 6, 13))
            .hasCashFloatOfCents(5_000)
            .hasVolunteerAccessCode("4821")
    }

    @Test
    fun `should keep the time of the server the stand was closed at`() {
        // Given the stand of the village fair is closed on 13/06/2027 at 23:10 in Paris
        val villageFair = givenTheVillageFairOpen()
        clock.setTo(Instant.parse("2027-06-13T21:10:00Z"))

        // When
        closeTheStand(ourAssociation, villageFair.id)

        // Then
        assertThat(events).hasClosedEvent(villageFair.id).closedAt(Instant.parse("2027-06-13T21:10:00Z"))
    }

    @Test
    fun `should count closing the stand as a change of the event`() {
        // Given
        val villageFair = givenTheVillageFairOpen()

        // When
        closeTheStand(ourAssociation, villageFair.id)

        // Then
        assertThat(events).hasClosedEvent(villageFair.id).hasBeenChangedTimes(2)
    }

    // Rule: A stand that is not open is not closed

    @Test
    fun `should refuse to close a stand already closed, and keep the time it was first closed at`() {
        // Given the organizer closed the stand on 13/06/2027 at 23:10
        val villageFair = givenTheVillageFairOpen()
        clock.setTo(Instant.parse("2027-06-13T21:10:00Z"))
        closeTheStand(ourAssociation, villageFair.id)
        clock.advanceBy(Duration.ofMinutes(5))

        // When
        val refusal = refusalOf { closeTheStand(ourAssociation, villageFair.id) }

        // Then
        refusal shouldBe StandClosed::class
        assertThat(events)
            .hasClosedEvent(villageFair.id)
            .closedAt(Instant.parse("2027-06-13T21:10:00Z"))
            .hasBeenChangedTimes(2)
    }

    @Test
    fun `should refuse to close the stand of an event in preparation as it is not open, and leave the event in preparation`() {
        // Given
        val schoolFair = villageFairInPreparation(name = "School fair", menu = menuOf(lemonadeId to lemonade)).also(events::save)

        // When
        val refusal = refusalOf { closeTheStand(ourAssociation, schoolFair.id) }

        // Then
        refusal shouldBe EventNotOpen::class
        assertThat(events).hasEventUnchanged(schoolFair).hasEventInPreparation(schoolFair.id)
    }

    @Test
    fun `should refuse to close the stand when another organizer closed it meanwhile`() {
        // Given another organizer closes the stand between the read and the save of this closing
        val villageFair = givenTheVillageFairOpen()
        val closedAtByTheOther = Instant.parse("2027-06-13T21:09:00Z")
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as OpenEvent).closeTheStand(closedAtByTheOther) }

        // When
        val refusal = refusalOf { CloseTheStand(changedMeanwhile, clock)(ourAssociation, villageFair.id) }

        // Then the closing of the other organizer is kept
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events).hasClosedEvent(villageFair.id).closedAt(closedAtByTheOther)
    }

    @Test
    fun `should refuse to close the stand of an unknown event`() {
        val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { closeTheStand(ourAssociation, unknownEventId) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse to close the stand of an event of another association as if it did not exist`() {
        // Given
        val theirEvent =
            events.saveWithItsStandOpen(villageFairInPreparation(association = anotherAssociation, menu = menuOf(lemonadeId to lemonade)))

        // When
        val refusal = refusalOf { closeTheStand(ourAssociation, theirEvent.id) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent).hasOpenEvent(theirEvent.id)
    }
}
