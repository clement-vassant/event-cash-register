package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.association.AssociationFixtures.aNewAssociation
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.EventSummary
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.StandSetupToCopy
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.testing.assertThatMyEvents
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.LocalDate

/**
 * Behaviour every EventQueryService adapter must honour, played against the in-memory fake and the jOOQ adapter.
 * Each test works for an association of its own, so that the events other tests saved in the database stay out of its list.
 */
interface EventQueryServiceContract {
    val events: EventRepository
    val queries: EventQueryService

    private val today: LocalDate get() = LocalDate.of(2026, 12, 4)

    private fun givenAnEvent(
        association: AssociationId,
        name: String,
        date: LocalDate,
    ): EventInPreparation = villageFairInPreparation(association = association, name = name, date = date).also(events::save)

    @Test
    fun `should list each event with its name, its date and its status`() {
        val association = aNewAssociation()
        val event = givenAnEvent(association, "Christmas market", LocalDate.of(2026, 12, 4))

        val listed = queries.findEventsOf(association).upcomingFirst(today)

        assertThatMyEvents(listed)
            .hasEvent(event.id)
            .isNamed("Christmas market")
            .isOn(LocalDate.of(2026, 12, 4))
            .isInPreparation()
    }

    @Test
    fun `should list an event whose stand is open as open`() {
        // Given
        val association = aNewAssociation()
        val event =
            events.saveWithItsStandOpen(
                villageFairInPreparation(
                    association = association,
                    name = "Christmas market",
                    date = LocalDate.of(2026, 12, 4),
                    menu = menuOf(MenuItemId.generate() to lemonade),
                ),
            )

        // When
        val listed = queries.findEventsOf(association).upcomingFirst(today)

        // Then
        assertThatMyEvents(listed).hasEvent(event.id).isNamed("Christmas market").isOpen()
    }

    @Test
    fun `should list an event whose stand is closed as closed`() {
        // Given
        val association = aNewAssociation()
        val event =
            events.saveWithItsStandClosed(
                villageFairInPreparation(
                    association = association,
                    name = "Christmas market",
                    date = LocalDate.of(2026, 12, 4),
                    menu = menuOf(MenuItemId.generate() to lemonade),
                ),
            )

        // When
        val listed = queries.findEventsOf(association).upcomingFirst(today)

        // Then
        assertThatMyEvents(listed).hasEvent(event.id).isNamed("Christmas market").isClosed()
    }

    @Test
    fun `should not list the events of another association`() {
        // Given
        val association = aNewAssociation()
        val ours = givenAnEvent(association, "Christmas market", LocalDate.of(2026, 12, 4))
        val theirs = givenAnEvent(aNewAssociation(), "Flea market", LocalDate.of(2027, 2, 2))

        // When
        val listed = queries.findEventsOf(association).upcomingFirst(today)

        // Then
        assertThatMyEvents(listed).listsIdsInOrder(listOf(ours.id)).doesNotList(theirs.id)
    }

    @Test
    fun `should list no event for an association without events`() {
        givenAnEvent(aNewAssociation(), "Flea market", LocalDate.of(2027, 2, 2))

        val listed = queries.findEventsOf(aNewAssociation()).upcomingFirst(today)

        assertThatMyEvents(listed).listsNoEvent()
    }

    @Test
    fun `should read the stand setup of each event, with its number of items, its cup deposit and its payment terminal`() {
        // Given
        val association = aNewAssociation()
        val event =
            villageFairInPreparation(
                association = association,
                name = "School fair 2026",
                menu = menuOf(MenuItemId.generate() to lemonade, MenuItemId.generate() to crepe),
                cupDepositCents = 200,
                paymentTerminal = PaymentTerminal.NONE,
            ).also(events::save)

        // When
        val setups = queries.findStandSetupsToCopyOf(association).upcomingFirst(today)

        // Then
        assertThat(setups).containsExactly(
            StandSetupToCopy(
                event = EventSummary(event.id, event.name, event.date, EventStatus.IN_PREPARATION),
                menuItemCount = 2,
                cupDeposit = CupDeposit.hydrate(Money.ofCents(200)),
                paymentTerminal = PaymentTerminal.NONE,
            ),
        )
    }

    @Test
    fun `should read the stand setup of an event whose stand is closed`() {
        val association = aNewAssociation()
        val event =
            events.saveWithItsStandClosed(
                villageFairInPreparation(
                    association = association,
                    menu =
                        menuOf(
                            MenuItemId.generate() to lemonade,
                        ),
                ),
            )

        val setups = queries.findStandSetupsToCopyOf(association).upcomingFirst(today)

        assertThat(setups.map { it.event.id }).containsExactly(event.id)
    }

    @Test
    fun `should not read the stand setups of another association`() {
        val association = aNewAssociation()
        villageFairInPreparation(association = aNewAssociation(), menu = menuOf(MenuItemId.generate() to lemonade)).also(events::save)

        val setups = queries.findStandSetupsToCopyOf(association).upcomingFirst(today)

        assertThat(setups).isEmpty()
    }
}
