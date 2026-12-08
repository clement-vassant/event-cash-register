package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.stand.StandAction
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import kotlin.reflect.full.memberProperties

/**
 * Each response lists its relations in a class of its own, so that the API description names them: an action of an
 * aggregate that no such class names would never reach the front.
 */
class RelationsTest {
    private val linksOfTheResponses = listOf(EventLinks::class, MenuItemLinks::class, CashRegisterLinks::class, OrderLinks::class)

    @Test
    fun `every action of an aggregate has its relation in a response`() {
        val relations = linksOfTheResponses.flatMap { links -> links.memberProperties.map { it.name } }
        val actions = EventAction.entries + StandAction.entries

        assertThat(relations).containsAll(actions.map { it.relation() })
    }

    // ADD_A_MENU_ITEM is the relation addAMenuItem, the name of the use case it stands for.
    private fun Enum<*>.relation(): String =
        name
            .lowercase()
            .split('_')
            .mapIndexed { index, word -> if (index == 0) word else word.replaceFirstChar(Char::uppercaseChar) }
            .joinToString("")
}
