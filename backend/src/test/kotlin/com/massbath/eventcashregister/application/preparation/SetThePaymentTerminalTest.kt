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
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.util.UUID

class SetThePaymentTerminalTest {
    private val events = InMemoryEventRepository()
    private val setThePaymentTerminal = SetThePaymentTerminal(events)

    private fun givenAnEventInPreparation(paymentTerminal: PaymentTerminal): EventInPreparation =
        villageFairInPreparation(paymentTerminal = paymentTerminal).also(events::save)

    private fun noPaymentTerminalFor(event: EventInPreparation) = SetThePaymentTerminalRequest(event.id, PaymentTerminal.NONE)

    private fun aPaymentTerminalFor(event: EventInPreparation) = SetThePaymentTerminalRequest(event.id, PaymentTerminal.AVAILABLE)

    // Rule: Setting the payment terminal replaces it

    @Test
    fun `should leave the stand without a payment terminal once the organizer declares it has none`() {
        // Given
        val event = givenAnEventInPreparation(PaymentTerminal.AVAILABLE)

        // When
        setThePaymentTerminal(ourAssociation, noPaymentTerminalFor(event))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasNoPaymentTerminal()
    }

    @Test
    fun `should give the stand a payment terminal again once the organizer declares it has one`() {
        // Given
        val event = givenAnEventInPreparation(PaymentTerminal.NONE)

        // When
        setThePaymentTerminal(ourAssociation, aPaymentTerminalFor(event))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasAPaymentTerminal()
    }

    @Test
    fun `should count setting the same payment terminal again as a change of the event`() {
        // Given
        val event = givenAnEventInPreparation(PaymentTerminal.AVAILABLE)

        // When
        setThePaymentTerminal(ourAssociation, aPaymentTerminalFor(event))

        // Then
        assertThat(events).hasEventInPreparation(event.id).hasBeenChangedTimes(1)
    }

    // Rule: The payment terminal can be set only while the event is in preparation

    @Test
    fun `should refuse to set the payment terminal once the stand is open and keep the previous one`() {
        // Given
        val openEvent =
            events.saveWithItsStandOpen(
                villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade), paymentTerminal = PaymentTerminal.AVAILABLE),
            )

        // When
        val refusal = refusalOf { setThePaymentTerminal(ourAssociation, SetThePaymentTerminalRequest(openEvent.id, PaymentTerminal.NONE)) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(openEvent).hasOpenEvent(openEvent.id).hasAPaymentTerminal()
    }

    // Rule: A change to an unknown event is refused

    @Test
    fun `should refuse to set the payment terminal of an unknown event`() {
        val unknownEvent = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        val refusal = refusalOf { setThePaymentTerminal(ourAssociation, SetThePaymentTerminalRequest(unknownEvent, PaymentTerminal.NONE)) }

        refusal shouldBe EventNotFound::class
        assertThat(events).hasNoEvent()
    }

    // Common behaviours of an organizer write

    @Test
    fun `should refuse to set the payment terminal when another organizer changed the event meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this setting
        val event = givenAnEventInPreparation(PaymentTerminal.AVAILABLE)
        val crepeId = MenuItemId.generate()
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val refusal = refusalOf { SetThePaymentTerminal(changedMeanwhile)(ourAssociation, noPaymentTerminalFor(event)) }

        // Then the change of the other organizer is kept, and the stand still has its payment terminal
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(crepeId))
            .hasAPaymentTerminal()
    }

    @Test
    fun `should refuse to set the payment terminal of an event of another association as if it did not exist`() {
        // Given
        val theirEvent =
            villageFairInPreparation(association = anotherAssociation, paymentTerminal = PaymentTerminal.AVAILABLE).also(events::save)

        // When
        val refusal = refusalOf { setThePaymentTerminal(ourAssociation, noPaymentTerminalFor(theirEvent)) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }
}
