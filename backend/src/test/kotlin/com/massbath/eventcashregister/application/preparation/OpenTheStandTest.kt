package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EmptyMenu
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

class OpenTheStandTest {
    private val events = InMemoryEventRepository()
    private val openTheStand = OpenTheStand(events)

    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private fun givenAnEventInPreparation(menu: Menu = menuOf(lemonadeId to lemonade)): EventInPreparation =
        villageFairInPreparation(menu = menu).also(events::save)

    @Test
    fun `should open the stand of an event in preparation whose menu holds an item`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        // When
        openTheStand(ourAssociation, event.id)

        // Then
        assertThat(events).hasOpenEvent(event.id)
    }

    @Test
    fun `should open the stand with the menu in order and the cup deposit as they were prepared`() {
        // Given
        val event =
            villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe), cupDepositCents = 100).also(events::save)

        // When
        openTheStand(ourAssociation, event.id)

        // Then
        assertThat(events)
            .hasOpenEvent(event.id)
            .hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
            .hasCupDepositOfCents(100)
            .lendsCups()
        assertThat(events)
            .hasOpenEvent(event.id)
            .hasMenuItem(lemonadeId)
            .named("Lemonade 25 cl")
            .pricedAtCents(200)
        assertThat(events)
            .hasOpenEvent(event.id)
            .hasMenuItem(crepeId)
            .named("Crêpe")
            .pricedAtCents(300)
    }

    @Test
    fun `should keep the name, the date, the cash float and the volunteer access code of the event once the stand is open`() {
        // Given
        val event =
            villageFairInPreparation(
                name = "Village fair",
                date = LocalDate.of(2027, 6, 14),
                cashFloatCents = 15_000,
                volunteerAccessCode = "4821",
                menu = menuOf(lemonadeId to lemonade),
            ).also(events::save)

        // When
        openTheStand(ourAssociation, event.id)

        // Then
        assertThat(events)
            .hasOpenEvent(event.id)
            .belongsTo(ourAssociation)
            .isNamed("Village fair")
            .isOn(LocalDate.of(2027, 6, 14))
            .hasCashFloatOfCents(15_000)
            .hasVolunteerAccessCode("4821")
    }

    @Test
    fun `should open the stand of an event that does not lend cups`() {
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), cupDepositCents = 0).also(events::save)

        openTheStand(ourAssociation, event.id)

        assertThat(events).hasOpenEvent(event.id).hasCupDepositOfCents(0).doesNotLendCups()
    }

    @Test
    fun `should open the stand of an event that has a payment terminal with its payment terminal`() {
        val event =
            villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), paymentTerminal = PaymentTerminal.AVAILABLE).also(events::save)

        openTheStand(ourAssociation, event.id)

        assertThat(events).hasOpenEvent(event.id).hasAPaymentTerminal()
    }

    @Test
    fun `should open the stand of an event that has no payment terminal without one`() {
        val event =
            villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), paymentTerminal = PaymentTerminal.NONE).also(events::save)

        openTheStand(ourAssociation, event.id)

        assertThat(events).hasOpenEvent(event.id).hasNoPaymentTerminal()
    }

    @Test
    fun `should count opening the stand as a change of the event`() {
        // Given
        val event = givenAnEventInPreparation()

        // When
        openTheStand(ourAssociation, event.id)

        // Then
        assertThat(events).hasOpenEvent(event.id).hasBeenChangedTimes(1)
    }

    @Test
    fun `should refuse to open the stand when the menu is empty and leave the event in preparation`() {
        // Given
        val event = givenAnEventInPreparation(Menu.empty())

        // When
        val refusal = refusalOf { openTheStand(ourAssociation, event.id) }

        // Then
        refusal shouldBe EmptyMenu::class
        assertThat(events).hasEventUnchanged(event).hasEventInPreparation(event.id)
    }

    @Test
    fun `should refuse to open a stand already open as the event is no longer in preparation`() {
        // Given
        val openEvent = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        // When
        val refusal = refusalOf { openTheStand(ourAssociation, openEvent.id) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(openEvent)
    }

    @Test
    fun `should refuse to open a stand once closed as the event is no longer in preparation, and leave it closed`() {
        // Given
        val closedEvent = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        // When
        val refusal = refusalOf { openTheStand(ourAssociation, closedEvent.id) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(closedEvent).hasClosedEvent(closedEvent.id)
    }

    @Test
    fun `should refuse to open the stand of an unknown event`() {
        val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { openTheStand(ourAssociation, unknownEventId) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    @Test
    fun `should refuse to open the stand when another organizer changed the event meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this opening
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { OpenTheStand(changedMeanwhile)(ourAssociation, event.id) }

        // Then the change of the other organizer is kept, and the event is still in preparation
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
    }

    @Test
    fun `should refuse to open the stand of an event of another association as if it did not exist`() {
        // Given
        val theirEvent =
            villageFairInPreparation(association = anotherAssociation, menu = menuOf(lemonadeId to lemonade)).also(events::save)

        // When
        val refusal = refusalOf { openTheStand(ourAssociation, theirEvent.id) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent).hasEventInPreparation(theirEvent.id)
    }
}
