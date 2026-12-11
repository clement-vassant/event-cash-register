package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventAction.ADD_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.CLOSE_THE_STAND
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
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

class ShowAnEventTest {
    private val events = InMemoryEventRepository()
    private val showAnEvent = ShowAnEvent(events)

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
}
