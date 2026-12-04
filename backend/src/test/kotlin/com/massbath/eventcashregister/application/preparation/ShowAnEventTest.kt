package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.EventAction.ADD_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.REMOVE_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.REVISE_A_MENU_ITEM
import com.massbath.eventcashregister.domain.event.EventAction.SET_THE_CUP_DEPOSIT
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.anotherOrganization
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.ourOrganization
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Test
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
        val view = showAnEvent(ourOrganization, event.id.value)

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

        val view = showAnEvent(ourOrganization, event.id.value)

        assertThat(view).hasMenuItemsInOrder(listOf(lemonadeId, crepeId, coffeeId))
        assertThat(view)
            .hasMenuItem(crepeId)
            .named("Crêpe")
            .inCategory("FOOD")
            .pricedAtCents(300)
    }

    @Test
    fun `should show a cup deposit of 0 as a stand that does not lend cups`() {
        val event = villageFairInPreparation(cupDepositCents = 0)
        events.save(event)

        val view = showAnEvent(ourOrganization, event.id.value)

        assertThat(view).hasCupDepositOfCents(0).doesNotLendCups()
    }

    @Test
    fun `should show a cup deposit above 0 as a stand that lends cups`() {
        val event = villageFairInPreparation(cupDepositCents = 100)
        events.save(event)

        val view = showAnEvent(ourOrganization, event.id.value)

        assertThat(view).hasCupDepositOfCents(100).lendsCups()
    }

    @Test
    fun `should offer to add a menu item and to set the cup deposit while the event is in preparation`() {
        val event = villageFairInPreparation()
        events.save(event)

        val view = showAnEvent(ourOrganization, event.id.value)

        assertThat(view).offersOnly(ADD_A_MENU_ITEM, SET_THE_CUP_DEPOSIT)
    }

    @Test
    fun `should offer to revise and remove each menu item while the event is in preparation`() {
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe))
        events.save(event)

        val view = showAnEvent(ourOrganization, event.id.value)

        assertThat(view).hasMenuItem(lemonadeId).offersOnly(REVISE_A_MENU_ITEM, REMOVE_A_MENU_ITEM)
        assertThat(view).hasMenuItem(crepeId).offersOnly(REVISE_A_MENU_ITEM, REMOVE_A_MENU_ITEM)
    }

    @Test
    fun `should find no event for an unknown id`() {
        val refusal = refusalOf { showAnEvent(ourOrganization, UUID.fromString("00000000-0000-0000-0000-000000000000")) }

        refusal shouldBe EventNotFound::class
    }

    @Test
    fun `should refuse to show an event of another organization as if it did not exist`() {
        // Given
        val theirEvent = villageFairInPreparation(organization = anotherOrganization)
        events.save(theirEvent)

        // When
        val refusal = refusalOf { showAnEvent(ourOrganization, theirEvent.id.value) }

        // Then
        refusal shouldBe EventNotFound::class
    }
}
