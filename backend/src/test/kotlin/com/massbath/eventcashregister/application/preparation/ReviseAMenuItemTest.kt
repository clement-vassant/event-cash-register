package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.application.preparation.MenuItemRequestFixtures.reviseIntoLemonade
import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EmptyMenuItemName
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.error.InvalidPrice
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNameTooLong
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.cola
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import com.massbath.eventcashregister.testing.shouldList
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import java.util.UUID

class ReviseAMenuItemTest {
    private val events = InMemoryEventRepository()
    private val reviseAMenuItem = ReviseAMenuItem(events)

    private val coffeeId = MenuItemId.generate()
    private val colaId = MenuItemId.generate()
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private fun givenAnEventInPreparation(menu: Menu): EventInPreparation = villageFairInPreparation(menu = menu).also(events::save)

    @Test
    fun `should revise an item while in preparation`() {
        // Given
        val typo = menuItem("Lemonade 25cl", Category.DRINK, priceCents = 200)
        val event = givenAnEventInPreparation(menuOf(lemonadeId to typo))

        // When
        reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 25 cl", priceCents = 250))

        // Then
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(lemonadeId))
            .hasMenuItem(lemonadeId)
            .named("Lemonade 25 cl")
            .inCategory(Category.DRINK)
            .pricedAtCents(250)
    }

    @Test
    fun `should revise the category of an item`() {
        val event = givenAnEventInPreparation(menuOf(crepeId to crepe))

        reviseAMenuItem(
            ourAssociation,
            reviseIntoLemonade(event.id, crepeId, name = "Crêpe", category = Category.DRINK, priceCents = 300),
        )

        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItem(crepeId)
            .named("Crêpe")
            .inCategory(Category.DRINK)
            .pricedAtCents(300)
    }

    @Test
    fun `should keep the place of a revised item on the menu`() {
        val event = givenAnEventInPreparation(menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe))

        reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 33 cl", priceCents = 300))

        assertThat(events).hasEventInPreparation(event.id).hasMenuItemsInOrder(listOf(coffeeId, lemonadeId, crepeId))
    }

    @Test
    fun `should let an item keep its own name when revised`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 25 cl", priceCents = 250))

        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItem(lemonadeId)
            .named("Lemonade 25 cl")
            .pricedAtCents(250)
    }

    @Test
    fun `should let an item change only the case of its name`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "LEMONADE 25 cl", priceCents = 200))

        assertThat(events).hasEventInPreparation(event.id).hasMenuItem(lemonadeId).named("LEMONADE 25 cl")
    }

    @Test
    fun `should normalise the revised name like an added one`() {
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

        reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "  Lemonade   33 cl "))

        assertThat(events).hasEventInPreparation(event.id).hasMenuItem(lemonadeId).named("Lemonade 33 cl")
    }

    @Test
    fun `should refuse a revision to a name already on the menu`() {
        // Given
        val event = givenAnEventInPreparation(menuOf(colaId to cola, lemonadeId to lemonade))

        // When
        val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "cola 33 cl  ")) }

        // Then
        refusal shouldBe MenuItemNameAlreadyTaken::class
        assertThat(events).hasEventUnchanged(event)
    }

    @Test
    fun `should refuse a revision to a name that differs only by spaces from another item`() {
        val event = givenAnEventInPreparation(menuOf(colaId to cola, lemonadeId to lemonade))

        val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = " Cola  33 cl ")) }

        refusal shouldBe MenuItemNameAlreadyTaken::class
        assertThat(events).hasEventUnchanged(event)
    }

    @Nested
    inner class InputRules {
        @ParameterizedTest
        @ValueSource(longs = [0, -1])
        fun `should refuse a revision priced at zero or below`(priceCents: Long) {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, priceCents = priceCents)) }

            refusal shouldBe InvalidPrice::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse a revision without a name`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "  ")) }

            refusal shouldBe EmptyMenuItemName::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse a revised name longer than 40 characters`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, lemonadeId, name = "A".repeat(41))) }

            refusal shouldBe MenuItemNameTooLong::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should report an empty name and an invalid price of a revision at once`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val revision = reviseIntoLemonade(event.id, lemonadeId, name = "", priceCents = 0)

            val refusal = refusalOf { reviseAMenuItem(ourAssociation, revision) }

            refusal.shouldList(EmptyMenuItemName::class, InvalidPrice::class)
            assertThat(events).hasEventUnchanged(event)
        }
    }

    @Nested
    inner class UnknownItemOrEvent {
        @Test
        fun `should refuse to revise an unknown item`() {
            val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))

            val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(event.id, MenuItemId.generate())) }

            refusal shouldBe MenuItemNotFound::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse to revise an item of an unknown event`() {
            val unknownEventId = EventId(UUID.fromString("00000000-0000-0000-0000-000000000000"))

            val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(unknownEventId, lemonadeId)) }

            refusal shouldBe EventNotFound::class
            assertThat(events).hasNoEvent()
        }
    }

    @Test
    fun `should refuse a revision when another organizer changed the menu meanwhile`() {
        // Given another organizer adds a crêpe between the read and the save of this revision
        val event = givenAnEventInPreparation(menuOf(lemonadeId to lemonade))
        val changedMeanwhile =
            ChangedMeanwhileEventRepository(events) { read -> (read as EventInPreparation).addAMenuItem(crepeId, crepe) }

        // When
        val revision = reviseIntoLemonade(event.id, lemonadeId, name = "Lemonade 33 cl", priceCents = 300)
        val refusal = refusalOf { ReviseAMenuItem(changedMeanwhile)(ourAssociation, revision) }

        // Then the change of the other organizer is kept, and this revision is refused
        refusal shouldBe EventChangedMeanwhile::class
        assertThat(events)
            .hasEventInPreparation(event.id)
            .hasMenuItemsInOrder(listOf(lemonadeId, crepeId))
            .hasMenuItem(lemonadeId)
            .named("Lemonade 25 cl")
            .pricedAtCents(200)
    }

    @Test
    fun `should refuse to revise an item of an event of another association as if the event did not exist`() {
        // Given
        val theirEvent =
            villageFairInPreparation(association = anotherAssociation, menu = menuOf(lemonadeId to lemonade)).also(events::save)

        // When
        val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(theirEvent.id, lemonadeId, priceCents = 300)) }

        // Then
        refusal shouldBe EventNotFound::class
        assertThat(events).hasEventUnchanged(theirEvent)
    }

    @Test
    fun `should refuse to revise an item once the stand is open and keep its price`() {
        // Given
        val openEvent = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(lemonadeId to lemonade)))

        // When
        val refusal = refusalOf { reviseAMenuItem(ourAssociation, reviseIntoLemonade(openEvent.id, lemonadeId, priceCents = 250)) }

        // Then
        refusal shouldBe EventNotInPreparation::class
        assertThat(events).hasEventUnchanged(openEvent)
    }
}
