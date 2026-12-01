package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.EventStatus
import com.massbath.eventcashregister.application.preparation.EventView
import com.massbath.eventcashregister.application.preparation.MenuItemView
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairClosed
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairOpen
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import java.time.LocalDate
import java.util.UUID

class JooqEventQueryServiceTest : PostgresTest() {
    @Autowired
    private lateinit var events: JooqEventRepository

    @Autowired
    private lateinit var queries: EventQueryService

    private val coffeeId = MenuItemId.generate()
    private val lemonadeId = MenuItemId.generate()
    private val crepeId = MenuItemId.generate()

    private val coffeeView = MenuItemView(coffeeId.value, "Coffee", "DRINK", 150, servedInCup = false, soldOut = false)
    private val lemonadeView = MenuItemView(lemonadeId.value, "Lemonade 25 cl", "DRINK", 200, servedInCup = true, soldOut = false)
    private val crepeView = MenuItemView(crepeId.value, "Crêpe", "FOOD", 300, servedInCup = false, soldOut = false)

    @Test
    fun `should show the menu of an event in preparation in order of addition`() {
        // Given
        val event = villageFairInPreparation(menu = menuOf(lemonadeId to lemonade, crepeId to crepe, coffeeId to coffee))
        events.save(event)

        // When
        val view = queries.findEvent(event.id.value)

        // Then
        assertThat(view).isEqualTo(
            EventView(
                id = event.id.value,
                name = "Village fair",
                date = LocalDate.of(2027, 6, 14),
                cashFloatCents = 15_000,
                volunteerAccessCode = "4821",
                status = EventStatus.IN_PREPARATION,
                menu = listOf(lemonadeView, crepeView, coffeeView),
            ),
        )
    }

    @Test
    fun `should show the menu with each item's price, cup and sold out flag`() {
        // Given
        val event = villageFairOpen(menu = menuOf(coffeeId to coffee, lemonadeId to lemonade, crepeId to crepe), soldOut = setOf(crepeId))
        events.save(event)

        // When
        val view = queries.findEvent(event.id.value)

        // Then
        assertThat(view?.status).isEqualTo(EventStatus.OPEN)
        assertThat(view?.menu).containsExactly(coffeeView, lemonadeView, crepeView.copy(soldOut = true))
    }

    @Test
    fun `should show a closed event with its menu`() {
        val event = villageFairClosed(menu = menuOf(coffeeId to coffee, crepeId to crepe))
        events.save(event)

        val view = queries.findEvent(event.id.value)

        assertThat(view?.status).isEqualTo(EventStatus.CLOSED)
        assertThat(view?.menu).containsExactly(coffeeView, crepeView)
    }

    @Test
    fun `should show only the menu of the requested event`() {
        val villageFair = villageFairInPreparation(menu = menuOf(coffeeId to coffee))
        val summerFestival = villageFairInPreparation(name = "Summer festival", menu = menuOf(crepeId to crepe))
        events.save(villageFair)
        events.save(summerFestival)

        val view = queries.findEvent(villageFair.id.value)

        assertThat(view?.menu).containsExactly(coffeeView)
    }

    @Test
    fun `should find no event for an unknown id`() {
        assertThat(queries.findEvent(UUID.fromString("00000000-0000-0000-0000-000000000000"))).isNull()
    }
}
