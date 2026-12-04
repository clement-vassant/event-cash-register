package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.cola
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.anotherOrganization
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.ourOrganization
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

/** Behaviour every EventRepository adapter must honour, played against the in-memory fake and the jOOQ adapter. */
interface EventRepositoryContract {
    val events: EventRepository

    @Test
    fun `should save and reload an event in preparation`() {
        // Given
        val event = villageFairInPreparation()

        // When
        events.save(event)

        // Then
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }

    @Test
    fun `should reload an event with an empty cash float and a past date`() {
        val event = villageFairInPreparation(cashFloatCents = 0, date = LocalDate.of(2026, 6, 14))

        events.save(event)

        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }

    @Test
    fun `should reload the volunteer access code with its leading zero`() {
        val event = villageFairInPreparation(volunteerAccessCode = "0482")

        events.save(event)

        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }

    @Test
    fun `should reload an event name of 80 characters outside the ASCII range`() {
        val event = villageFairInPreparation(name = "🍺".repeat(80))

        events.save(event)

        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }

    @Test
    fun `should reload an event with its cup deposit`() {
        val event = villageFairInPreparation(cupDepositCents = 100)

        events.save(event)

        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }

    @Test
    fun `should reload a changed cup deposit`() {
        // Given
        val event = villageFairInPreparation(cupDepositCents = 100)
        events.save(event)
        val withoutCups = villageFairInPreparation(id = event.id, cupDepositCents = 0, version = 1)

        // When
        events.save(withoutCups)

        // Then
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(withoutCups)
    }

    @Test
    fun `should find no event for an unknown id`() {
        val unknownId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        assertThat(events.findBy(unknownId, ourOrganization)).isNull()
    }

    @Test
    fun `should refuse to get an unknown event`() {
        val unknownId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

        refusalOf { events.getBy(unknownId, ourOrganization) } shouldBe EventNotFound::class
        refusalOf { events.getInPreparation(unknownId, ourOrganization) } shouldBe EventNotFound::class
    }

    @Test
    fun `should reload the organization an event was prepared for`() {
        val event = villageFairInPreparation(organization = anotherOrganization)

        events.save(event)

        assertThat(events.findBy(event.id, anotherOrganization)?.organization).isEqualTo(anotherOrganization)
    }

    @Test
    fun `should find no event of another organization`() {
        val event = villageFairInPreparation(organization = ourOrganization)
        events.save(event)

        assertThat(events.findBy(event.id, anotherOrganization)).isNull()
    }

    @Test
    fun `should refuse to get an event of another organization as an unknown event`() {
        val event = villageFairInPreparation(organization = ourOrganization)
        events.save(event)

        refusalOf { events.getBy(event.id, anotherOrganization) } shouldBe EventNotFound::class
        refusalOf { events.getInPreparation(event.id, anotherOrganization) } shouldBe EventNotFound::class
    }

    @Test
    fun `should get a saved event in preparation`() {
        val event = villageFairInPreparation()
        events.save(event)

        assertThat(events.getInPreparation(event.id, ourOrganization)).isEqualTo(event)
    }

    // Map equality ignores order: the order of the menu is checked on its keys.
    private fun menuOrderOf(id: EventId): List<MenuItemId> =
        events
            .findBy(id, ourOrganization)
            ?.menu
            ?.items
            ?.keys
            .orEmpty()
            .toList()

    @Test
    fun `should reload an event with its menu in order`() {
        // Given
        val coffeeId = MenuItemId.generate()
        val lemonadeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = villageFairInPreparation(menu = menuOf(crepeId to crepe, coffeeId to coffee, lemonadeId to lemonade))

        // When
        events.save(event)

        // Then
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
        assertThat(menuOrderOf(event.id)).containsExactly(crepeId, coffeeId, lemonadeId)
    }

    @Test
    fun `should reload an item name of 40 characters outside the ASCII range`() {
        val event = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to menuItem("🍺".repeat(40), Category.DRINK, 350)))

        events.save(event)

        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }

    @Test
    fun `should reload a revised item at its place`() {
        // Given
        val coffeeId = MenuItemId.generate()
        val lemonadeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = villageFairInPreparation(menu = menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe))
        events.save(event)
        val revised =
            villageFairInPreparation(
                id = event.id,
                menu = menuOf(coffeeId to coffee, lemonadeId to menuItem("Lemonade 33 cl", Category.DRINK, 300), crepeId to crepe),
                version = 1,
            )

        // When
        events.save(revised)

        // Then
        assertThat(events.findBy(revised.id, ourOrganization)).isEqualTo(revised)
        assertThat(menuOrderOf(revised.id)).containsExactly(coffeeId, lemonadeId, crepeId)
    }

    @Test
    fun `should forget a removed item on save`() {
        // Given
        val coffeeId = MenuItemId.generate()
        val lemonadeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = villageFairInPreparation(menu = menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe))
        events.save(event)
        val withoutLemonade = villageFairInPreparation(id = event.id, menu = menuOf(coffeeId to coffee, crepeId to crepe), version = 1)

        // When
        events.save(withoutLemonade)

        // Then
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(withoutLemonade)
        assertThat(menuOrderOf(event.id)).containsExactly(coffeeId, crepeId)
    }

    @Test
    fun `should forget every item when the last one is removed`() {
        val event = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade))
        events.save(event)
        val withEmptyMenu = villageFairInPreparation(id = event.id, version = 1)

        events.save(withEmptyMenu)

        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(withEmptyMenu)
    }

    @Test
    fun `should add an item after the remaining ones once another was removed`() {
        // Given
        val coffeeId = MenuItemId.generate()
        val lemonadeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = villageFairInPreparation(menu = menuOf(coffeeId to coffee, lemonadeId to lemonade))
        events.save(event)

        // When
        events.save(villageFairInPreparation(id = event.id, menu = menuOf(lemonadeId to lemonade, crepeId to crepe), version = 1))

        // Then
        assertThat(menuOrderOf(event.id)).containsExactly(lemonadeId, crepeId)
    }

    @Test
    fun `should accept a new item named like a removed one`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to lemonade))
        events.save(event)
        val withNewLemonade = villageFairInPreparation(id = event.id, menu = menuOf(MenuItemId.generate() to lemonade), version = 1)

        // When
        events.save(withNewLemonade)

        // Then
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(withNewLemonade)
    }

    @Test
    fun `should let two events have an item of the same name`() {
        val villageFair = villageFairInPreparation(menu = menuOf(MenuItemId.generate() to cola))
        val summerFestival = villageFairInPreparation(name = "Summer festival", menu = menuOf(MenuItemId.generate() to cola))

        events.save(villageFair)
        events.save(summerFestival)

        assertThat(events.findBy(villageFair.id, ourOrganization)).isEqualTo(villageFair)
        assertThat(events.findBy(summerFestival.id, ourOrganization)).isEqualTo(summerFestival)
    }

    @Test
    fun `should refuse to save an event changed since it was read`() {
        // Given two organizers who read the same menu
        val coffeeId = MenuItemId.generate()
        val event = villageFairInPreparation(menu = menuOf(coffeeId to coffee))
        events.save(event)
        val readByFirst = events.findBy(event.id, ourOrganization) as EventInPreparation
        val readBySecond = events.findBy(event.id, ourOrganization) as EventInPreparation
        val withLemonade = readByFirst.addAMenuItem(MenuItemId.generate(), lemonade)
        events.save(withLemonade)

        // When the second one saves a change made on the menu read before the first change
        val refusal = refusalOf { events.save(readBySecond.addAMenuItem(MenuItemId.generate(), crepe)) }

        // Then the first change is kept
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(withLemonade)
    }

    @Test
    fun `should refuse to save a new event over an existing one`() {
        val event = villageFairInPreparation()
        events.save(event)

        val refusal = refusalOf { events.save(villageFairInPreparation(id = event.id, name = "Summer festival")) }

        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events.findBy(event.id, ourOrganization)).isEqualTo(event)
    }
}
