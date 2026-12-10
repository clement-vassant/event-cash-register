package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.stand.ClosedStand
import com.massbath.eventcashregister.domain.stand.StandNotYetOpen
import com.massbath.eventcashregister.domain.stand.StandRepository
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.util.UUID

/** Behaviour every StandRepository adapter must honour, played against the in-memory fake and the jOOQ adapter. */
interface StandRepositoryContract {
    val events: EventRepository
    val stands: StandRepository

    @Test
    fun `should get the open stand of an event by its id alone, menu in order, whatever its association`() {
        // Given
        val lemonadeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val prepared =
            villageFairInPreparation(
                association = anotherAssociation,
                name = "Village fair",
                volunteerAccessCode = "0482",
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = 100,
            )

        // When
        val openEvent = events.saveWithItsStandOpen(prepared)

        // Then
        val stand = stands.getOpen(openEvent.id)
        assertThat(stand.id).isEqualTo(openEvent.id)
        assertThat(stand.eventName).isEqualTo(openEvent.name)
        assertThat(stand.accessCode).isEqualTo(openEvent.accessCode)
        assertThat(stand.cupDeposit).isEqualTo(openEvent.cupDeposit)
        assertThat(stand.menu.items.keys).containsExactly(lemonadeId, crepeId)
    }

    @Test
    fun `should get the open stand of an event that has a payment terminal with its payment terminal`() {
        val prepared =
            villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade), paymentTerminal = PaymentTerminal.AVAILABLE)

        val openEvent = events.saveWithItsStandOpen(prepared)

        assertThat(stands.getOpen(openEvent.id).paymentTerminal).isEqualTo(PaymentTerminal.AVAILABLE)
    }

    @Test
    fun `should get the open stand of an event that has no payment terminal without one`() {
        val prepared = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade), paymentTerminal = PaymentTerminal.NONE)

        val openEvent = events.saveWithItsStandOpen(prepared)

        assertThat(stands.getOpen(openEvent.id).paymentTerminal).isEqualTo(PaymentTerminal.NONE)
    }

    @Test
    fun `should find the stand of an event in preparation not yet open`() {
        val event = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade))
        events.save(event)

        assertThat(stands.findBy(event.id)).isEqualTo(StandNotYetOpen(event.id))
    }

    @Test
    fun `should refuse to get the stand of an event in preparation as open`() {
        val event = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade))
        events.save(event)

        refusalOf { stands.getOpen(event.id) } shouldBe EventNotOpen::class
    }

    @Test
    fun `should find the stand of a closed event closed`() {
        val closedEvent = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade)))

        assertThat(stands.findBy(closedEvent.id)).isEqualTo(ClosedStand(closedEvent.id))
    }

    @Test
    fun `should refuse to get the stand of a closed event as open as it is closed`() {
        val closedEvent = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade)))

        refusalOf { stands.getOpen(closedEvent.id) } shouldBe StandClosed::class
    }

    @Test
    fun `should find no stand for an unknown event`() {
        val unknownId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        assertThat(stands.findBy(unknownId)).isNull()
    }

    @Test
    fun `should refuse to get the stand of an unknown event as open`() {
        val unknownId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        refusalOf { stands.getOpen(unknownId) } shouldBe EventNotFound::class
    }
}
