package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationFixtures.anotherAssociation
import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.error.MenuNotEmpty
import com.massbath.eventcashregister.domain.error.NothingToCopy
import com.massbath.eventcashregister.domain.event.Category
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
import com.massbath.eventcashregister.domain.event.addAMenuItem
import com.massbath.eventcashregister.domain.event.saveWithItsStandClosed
import com.massbath.eventcashregister.domain.event.saveWithItsStandOpen
import com.massbath.eventcashregister.infrastructure.persistence.ChangedMeanwhileEventRepository
import com.massbath.eventcashregister.infrastructure.persistence.InMemoryEventRepository
import com.massbath.eventcashregister.testing.assertThat
import com.massbath.eventcashregister.testing.refusalOf
import com.massbath.eventcashregister.testing.shouldBe
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

class CopyAStandSetupTest {
    private val events = InMemoryEventRepository()
    private val copyAStandSetup = CopyAStandSetup(events)

    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private fun schoolFair2026(
        menu: Menu = menuOf(lemonadeId to lemonade, crepeId to crepe),
        cupDepositCents: Long = 0,
        paymentTerminal: PaymentTerminal = PaymentTerminal.AVAILABLE,
    ): EventInPreparation =
        villageFairInPreparation(
            name = "School fair 2026",
            date = LocalDate.of(2026, 6, 13),
            menu = menu,
            cupDepositCents = cupDepositCents,
            paymentTerminal = paymentTerminal,
        )

    private fun givenSchoolFair2027(
        menu: Menu = Menu.empty(),
        cupDepositCents: Long = 0,
        paymentTerminal: PaymentTerminal = PaymentTerminal.AVAILABLE,
    ): EventInPreparation =
        villageFairInPreparation(
            name = "School fair 2027",
            menu = menu,
            cupDepositCents = cupDepositCents,
            paymentTerminal = paymentTerminal,
        ).also(events::save)

    private fun copy(
        into: EventInPreparation,
        from: EventId,
    ) = copyAStandSetup(ourAssociation, CopyAStandSetupRequest(eventId = into.id, copiedFrom = from))

    @Nested
    inner class TheCopiedMenu {
        @Test
        fun `should copy the items in the same order, with the same names, categories and prices`() {
            // Given
            val source = schoolFair2026().also(events::save)
            val event = givenSchoolFair2027()

            // When
            copy(into = event, from = source.id)

            // Then
            assertThat(events)
                .hasEventInPreparation(event.id)
                .hasMenuItemsNamedInOrder("Lemonade 25 cl", "Crêpe")
            assertThat(events)
                .hasEventInPreparation(event.id)
                .hasMenuItemNamed("Crêpe")
                .inCategory(Category.FOOD)
                .pricedAtCents(300)
        }

        @Test
        fun `should give each copied item an id of its own`() {
            val source = schoolFair2026().also(events::save)
            val event = givenSchoolFair2027()

            copy(into = event, from = source.id)

            assertThat(events).hasEventInPreparation(event.id).hasNoMenuItemAmong(listOf(lemonadeId, crepeId))
        }

        @Test
        fun `should leave the event copied from as it was`() {
            val source = schoolFair2026().also(events::save)
            val event = givenSchoolFair2027()

            copy(into = event, from = source.id)

            assertThat(events).hasEventUnchanged(source)
        }

        @Test
        fun `should count the copy as one change of the event`() {
            val source = schoolFair2026().also(events::save)
            val event = givenSchoolFair2027()

            copy(into = event, from = source.id)

            assertThat(events).hasEventInPreparation(event.id).hasBeenChangedTimes(1)
        }
    }

    @Nested
    inner class TheCopiedSettings {
        @Test
        fun `should copy a cup deposit and the absence of a payment terminal`() {
            // Given
            val source = schoolFair2026(cupDepositCents = 200, paymentTerminal = PaymentTerminal.NONE).also(events::save)
            val event = givenSchoolFair2027(cupDepositCents = 0, paymentTerminal = PaymentTerminal.AVAILABLE)

            // When
            copy(into = event, from = source.id)

            // Then
            assertThat(events)
                .hasEventInPreparation(event.id)
                .lendsCups()
                .hasCupDepositOfCents(200)
                .hasNoPaymentTerminal()
        }

        @Test
        fun `should copy a stand that lends no cups over one that lends them`() {
            val source = schoolFair2026(cupDepositCents = 0).also(events::save)
            val event = givenSchoolFair2027(cupDepositCents = 150)

            copy(into = event, from = source.id)

            assertThat(events).hasEventInPreparation(event.id).doesNotLendCups().hasNoCupDeposit()
        }
    }

    @Nested
    inner class TheEventCopiedFrom {
        @Test
        fun `should copy from an event whose stand is open`() {
            val source = events.saveWithItsStandOpen(schoolFair2026())
            val event = givenSchoolFair2027()

            copy(into = event, from = source.id)

            assertThat(events).hasEventInPreparation(event.id).hasMenuItemsNamedInOrder("Lemonade 25 cl", "Crêpe")
        }

        @Test
        fun `should copy from an event whose stand is closed`() {
            val source = events.saveWithItsStandClosed(schoolFair2026())
            val event = givenSchoolFair2027()

            copy(into = event, from = source.id)

            assertThat(events).hasEventInPreparation(event.id).hasMenuItemsNamedInOrder("Lemonade 25 cl", "Crêpe")
        }

        @Test
        fun `should refuse to copy from an event whose menu is empty`() {
            // Given
            val source = schoolFair2026(menu = Menu.empty(), cupDepositCents = 200).also(events::save)
            val event = givenSchoolFair2027()

            // When
            val refusal = refusalOf { copy(into = event, from = source.id) }

            // Then
            refusal shouldBe NothingToCopy::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse to copy from the event of another association as not found`() {
            val source = villageFairInPreparation(association = anotherAssociation, menu = menuOf(crepeId to crepe)).also(events::save)
            val event = givenSchoolFair2027()

            val refusal = refusalOf { copy(into = event, from = source.id) }

            refusal shouldBe EventNotFound::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse to copy from an event that does not exist`() {
            val event = givenSchoolFair2027()

            val refusal = refusalOf { copy(into = event, from = EventId(UUID.randomUUID())) }

            refusal shouldBe EventNotFound::class
            assertThat(events).hasEventUnchanged(event)
        }
    }

    @Nested
    inner class TheEventCopiedInto {
        @Test
        fun `should refuse to copy into a menu that holds an item`() {
            // Given
            val source = schoolFair2026().also(events::save)
            val event = givenSchoolFair2027(menu = menuOf(MenuItemId.generate() to coffee))

            // When
            val refusal = refusalOf { copy(into = event, from = source.id) }

            // Then
            refusal shouldBe MenuNotEmpty::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should check the menu of the event before the menu copied from`() {
            val source = schoolFair2026(menu = Menu.empty()).also(events::save)
            val event = givenSchoolFair2027(menu = menuOf(MenuItemId.generate() to coffee))

            val refusal = refusalOf { copy(into = event, from = source.id) }

            refusal shouldBe MenuNotEmpty::class
        }

        @Test
        fun `should refuse to copy into an event whose stand is open`() {
            val source = schoolFair2026().also(events::save)
            val event = events.saveWithItsStandOpen(villageFairInPreparation(menu = menuOf(MenuItemId.generate() to coffee)))

            val refusal = refusalOf { copyAStandSetup(ourAssociation, CopyAStandSetupRequest(event.id, source.id)) }

            refusal shouldBe EventNotInPreparation::class
            assertThat(events).hasEventUnchanged(event)
        }

        @Test
        fun `should refuse to copy into an event that does not exist, before reading the event copied from`() {
            val refusal =
                refusalOf {
                    copyAStandSetup(ourAssociation, CopyAStandSetupRequest(EventId(UUID.randomUUID()), EventId(UUID.randomUUID())))
                }

            refusal shouldBe EventNotFound::class
        }

        @Test
        fun `should refuse the copy when the event changed between its read and its save`() {
            // Given
            val source = schoolFair2026().also(events::save)
            val event = givenSchoolFair2027()
            val addedMeanwhile =
                ChangedMeanwhileEventRepository(events) { read ->
                    if (read.id == event.id && read is EventInPreparation) read.addAMenuItem(MenuItemId.generate(), coffee) else read
                }

            // When
            val refusal =
                refusalOf { CopyAStandSetup(addedMeanwhile)(ourAssociation, CopyAStandSetupRequest(event.id, source.id)) }

            // Then
            refusal shouldBe EventChangedMeanwhile::class
            assertThat(events).hasEventInPreparation(event.id).hasMenuItemsNamedInOrder("Coffee")
        }
    }
}
