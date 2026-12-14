package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventAction.ADD_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.CLOSE_THE_STAND
import com.massbath.eventcashregister.domain.event.EventAction.COPY_A_STAND_SETUP
import com.massbath.eventcashregister.domain.event.EventAction.LIST_THE_SALES
import com.massbath.eventcashregister.domain.event.EventAction.OPEN_THE_STAND
import com.massbath.eventcashregister.domain.event.EventAction.REMOVE_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.REVISE_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.SET_THE_CUP_DEPOSIT
import com.massbath.eventcashregister.domain.event.EventAction.SET_THE_PAYMENT_TERMINAL
import com.massbath.eventcashregister.domain.event.EventAction.SHOW_THE_EVENT_REPORT
import com.massbath.eventcashregister.domain.event.EventAction.START_LENDING_CUPS
import com.massbath.eventcashregister.domain.event.EventAction.STOP_LENDING_CUPS
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventQueryService
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.TestClock
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

class ShowAnEventTest {
    private val events = InMemoryEventRepository()
    private val clock = TestClock(Instant.parse("2026-12-10T10:00:00Z"))
    private val showAnEvent = ShowAnEvent(events, InMemoryEventQueryService(events), clock)

    private val coffeeId = MenuItemId.generate()
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    @Test
    fun `should show an event in preparation with its volunteer access code and an empty menu`() {
        // Given
        val event = villageFairInPreparation(name = "Village fair", cashFloatCents = 15_000, volunteerAccessCode = "4821")
        events.save(event)

        // When
        val view = showAnEvent(ourAssociation, event.id)

        // Then
        assertThat(view)
            .isInPreparation()
            .isNamed("Village fair")
            .isOn(LocalDate.of(2027, 6, 14))
            .hasCashFloatOfCents(15_000)
            .hasVolunteerAccessCode("4821")
            .hasAnEmptyMenu()
    }

    @Test
    fun `should show the menu in order of addition`() {
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe, coffeeId to coffee))
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasMenuItemsInOrder(listOf(lemonadeId, crepeId, coffeeId))
        assertThat(view)
            .hasMenuItem(crepeId)
            .named("Crêpe")
            .inCategory(Category.FOOD)
            .pricedAtCents(300)
    }

    @Test
    fun `should show a stand that lends no cups without a cup deposit`() {
        val event = villageFairInPreparation(cupDepositCents = 0)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasCupDepositOfCents(0).doesNotLendCups()
    }

    @Test
    fun `should show the cup deposit of a stand that lends cups`() {
        val event = villageFairInPreparation(cupDepositCents = 100)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasCupDepositOfCents(100).lendsCups()
    }

    @Test
    fun `should show an event whose stand has a payment terminal`() {
        val event = villageFairInPreparation(paymentTerminal = PaymentTerminal.AVAILABLE)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasAPaymentTerminal()
    }

    @Test
    fun `should show an event whose stand has no payment terminal`() {
        val event = villageFairInPreparation(paymentTerminal = PaymentTerminal.NONE)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasNoPaymentTerminal()
    }

    @Test
    fun `should offer to add a menu item, to start lending cups and to set the payment terminal on a newly prepared event`() {
        val event = villageFairInPreparation()
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).offersOnly(ADD_A_MENU_ITEM, START_LENDING_CUPS, SET_THE_PAYMENT_TERMINAL)
    }

    @Test
    fun `should offer to start lending cups while the stand of an event in preparation lends none`() {
        val event = villageFairInPreparation(cupDepositCents = 0)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isInPreparation().offers(START_LENDING_CUPS)
    }

    @Test
    fun `should offer neither to set the cup deposit nor to stop lending cups while the stand lends no cups`() {
        val event = villageFairInPreparation(cupDepositCents = 0)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isInPreparation().doesNotOffer(SET_THE_CUP_DEPOSIT, STOP_LENDING_CUPS)
    }

    @Test
    fun `should offer to set the cup deposit and to stop lending cups while the stand of an event in preparation lends cups`() {
        val event = villageFairInPreparation(cupDepositCents = 100)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isInPreparation().offers(SET_THE_CUP_DEPOSIT, STOP_LENDING_CUPS)
    }

    @Test
    fun `should not offer to start lending cups while the stand already lends them`() {
        val event = villageFairInPreparation(cupDepositCents = 100)
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isInPreparation().doesNotOffer(START_LENDING_CUPS)
    }

    @Test
    fun `should offer to revise and remove each menu item while the event is in preparation`() {
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe))
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasMenuItem(lemonadeId).offersOnly(REVISE_A_MENU_ITEM, REMOVE_A_MENU_ITEM)
        assertThat(view).hasMenuItem(crepeId).offersOnly(REVISE_A_MENU_ITEM, REMOVE_A_MENU_ITEM)
    }

    @Test
    fun `should offer to open the stand once the menu holds an item`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade))
        events.save(event)

        // When
        val view = showAnEvent(ourAssociation, event.id)

        // Then
        assertThat(view).offersOnly(ADD_A_MENU_ITEM, START_LENDING_CUPS, SET_THE_PAYMENT_TERMINAL, OPEN_THE_STAND)
    }

    @Test
    fun `should not offer to open the stand while the menu is empty`() {
        val event = villageFairInPreparation(menu = Menu.empty())
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isInPreparation().doesNotOffer(OPEN_THE_STAND)
    }

    @Test
    fun `should give an event in preparation no volunteer cash register`() {
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade))
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasNoVolunteerCashRegister()
    }

    @Test
    fun `should show an open event as open, with its menu in order and its cup deposit`() {
        // Given
        val prepared = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe), cupDepositCents = 100)
        val event = events.saveWithItsStandOpen(prepared)

        // When
        val view = showAnEvent(ourAssociation, event.id)

        // Then
        assertThat(view)
            .isOpen()
            .isNamed("Village fair")
            .hasVolunteerAccessCode("4821")
            .hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
            .hasCupDepositOfCents(100)
            .lendsCups()
    }

    @Test
    fun `should show the payment terminal of an open event as it was when its stand opened`() {
        // Given
        val prepared = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), paymentTerminal = PaymentTerminal.NONE)
        val event = events.saveWithItsStandOpen(prepared)

        // When
        val view = showAnEvent(ourAssociation, event.id)

        // Then
        assertThat(view).isOpen().hasNoPaymentTerminal()
    }

    @Test
    fun `should not offer to set the payment terminal of an open event`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isOpen().hasAPaymentTerminal().doesNotOffer(SET_THE_PAYMENT_TERMINAL)
    }

    @Test
    fun `should offer only to close the stand, to show the report and to list the sales of an open event`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).offersOnly(CLOSE_THE_STAND, SHOW_THE_EVENT_REPORT, LIST_THE_SALES)
    }

    @Test
    fun `should offer no change of the cup deposit of an open event that lends cups, its cup deposit being frozen`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade), cupDepositCents = 100))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view)
            .isOpen()
            .lendsCups()
            .hasCupDepositOfCents(100)
            .offersOnly(CLOSE_THE_STAND, SHOW_THE_EVENT_REPORT, LIST_THE_SALES)
    }

    @Test
    fun `should offer neither to close the stand, nor to show the report, nor to list the sales of an event in preparation`() {
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade))
        events.save(event)

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).doesNotOffer(CLOSE_THE_STAND, SHOW_THE_EVENT_REPORT, LIST_THE_SALES)
    }

    @Test
    fun `should give an open event no closing time`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).isOpen().hasNoClosingTime()
    }

    @Test
    fun `should show a closed event as closed, with the time its stand was closed at and its menu in order`() {
        // Given
        val prepared = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe), cupDepositCents = 100)
        val event = events.saveWithItsStandClosed(prepared, closedAt = Instant.parse("2027-06-13T21:10:00Z"))

        // When
        val view = showAnEvent(ourAssociation, event.id)

        // Then
        assertThat(view)
            .isClosed()
            .closedAt(Instant.parse("2027-06-13T21:10:00Z"))
            .isNamed("Village fair")
            .hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
            .hasCupDepositOfCents(100)
    }

    @Test
    fun `should offer only to show the report and to list the sales of a closed event`() {
        val event = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).offersOnly(SHOW_THE_EVENT_REPORT, LIST_THE_SALES)
        assertThat(view).hasMenuItem(lemonadeId).offersNoAction()
    }

    @Test
    fun `should give a closed event no volunteer cash register`() {
        val event = events.saveWithItsStandClosed(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasNoVolunteerCashRegister()
    }

    @Test
    fun `should offer neither to revise nor to remove a menu item of an open event`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasMenuItem(lemonadeId).offersNoAction()
        assertThat(view).hasMenuItem(crepeId).offersNoAction()
    }

    @Test
    fun `should give an open event a volunteer cash register`() {
        val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        val view = showAnEvent(ourAssociation, event.id)

        assertThat(view).hasAVolunteerCashRegister()
    }

    @Test
    fun `should find no event for an unknown id`() {
        val refusal = refusalOf { showAnEvent(ourAssociation, EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))) }

        refusal shouldBe EventNotFound::class
    }

    @Test
    fun `should refuse to show an event of another association as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(association = anotherAssociation)
        events.save(theirEvent)

        // When
        val refusal = refusalOf { showAnEvent(ourAssociation, theirEvent.id) }

        // Then
        refusal shouldBe EventNotFound::class
    }

    @Nested
    inner class StandSetupsToCopy {
        private fun givenAnEventWithAMenu(
            name: String,
            date: LocalDate,
            association: AssociationId = ourAssociation,
        ): EventInPreparation =
            villageFairInPreparation(association = association, name = name, date = date, menu = menuOf(MenuItemId.generate() to lemonade))
                .also(events::save)

        private fun givenSchoolFair2027(menu: Menu = Menu.empty()): EventInPreparation =
            villageFairInPreparation(name = "School fair 2027", date = LocalDate.of(2027, 6, 12), menu = menu).also(events::save)

        @Test
        fun `should offer to copy the stand setup of another event while the menu is empty`() {
            // Given
            val source = givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            val event = givenSchoolFair2027()

            // When
            val view = showAnEvent(ourAssociation, event.id)

            // Then
            assertThat(view).offersToCopyTheStandSetupsOf("School fair 2026")
            assertThat(view).hasStandSetupToCopyOf("School fair 2026").isOf(source.id).offersOnly(COPY_A_STAND_SETUP)
        }

        @Test
        fun `should not offer to copy a stand setup once the menu holds an item`() {
            givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            val event = givenSchoolFair2027(menu = menuOf(coffeeId to coffee))

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersNoStandSetupToCopy()
        }

        @Test
        fun `should not offer to copy a stand setup into an event whose stand is open`() {
            givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(coffeeId to coffee)))

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersNoStandSetupToCopy()
        }

        @Test
        fun `should offer nothing to copy when no other event has a menu`() {
            val event = givenSchoolFair2027()

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersNoStandSetupToCopy()
        }

        @Test
        fun `should not offer the events whose menu is empty`() {
            givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            villageFairInPreparation(name = "Lotto", cupDepositCents = 100).also(events::save)
            val event = givenSchoolFair2027()

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersToCopyTheStandSetupsOf("School fair 2026")
        }

        @Test
        fun `should offer the events in the order of my events`() {
            // Given today is 10/12/2026
            givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            givenAnEventWithAMenu("Christmas market", LocalDate.of(2026, 12, 19))
            val event = givenSchoolFair2027()

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersToCopyTheStandSetupsOf("Christmas market", "School fair 2026")
        }

        @Test
        fun `should offer the events whatever their status`() {
            givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            events.saveWithItsStandOpen(
                villageFairInPreparation(
                    name = "Christmas market",
                    date = LocalDate.of(2026, 12, 19),
                    menu =
                        menuOf(
                            lemonadeId to lemonade,
                        ),
                ),
            )
            events.saveWithItsStandClosed(
                villageFairInPreparation(
                    name = "Spring fair",
                    date = LocalDate.of(2026, 4, 4),
                    menu =
                        menuOf(
                            crepeId to crepe,
                        ),
                ),
            )
            val event = givenSchoolFair2027()

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersToCopyTheStandSetupsOf("Christmas market", "School fair 2026", "Spring fair")
        }

        @Test
        fun `should not offer the events of another association`() {
            givenAnEventWithAMenu("Lotto", LocalDate.of(2026, 6, 13), association = anotherAssociation)
            val event = givenSchoolFair2027()

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).offersNoStandSetupToCopy()
        }

        @Test
        fun `should show what each stand setup to copy holds`() {
            // Given
            villageFairInPreparation(
                name = "School fair 2026",
                date = LocalDate.of(2026, 6, 13),
                menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
                cupDepositCents = 200,
                paymentTerminal = PaymentTerminal.NONE,
            ).also(events::save)
            val event = givenSchoolFair2027()

            // When
            val view = showAnEvent(ourAssociation, event.id)

            // Then
            assertThat(view)
                .hasStandSetupToCopyOf("School fair 2026")
                .isOn(LocalDate.of(2026, 6, 13))
                .hasMenuItems(2)
                .lendsCups()
                .hasCupDepositOfCents(200)
                .hasNoPaymentTerminal()
        }

        @Test
        fun `should show a stand setup to copy that lends no cups`() {
            givenAnEventWithAMenu("School fair 2026", LocalDate.of(2026, 6, 13))
            val event = givenSchoolFair2027()

            val view = showAnEvent(ourAssociation, event.id)

            assertThat(view).hasStandSetupToCopyOf("School fair 2026").doesNotLendCups()
        }
    }
}
