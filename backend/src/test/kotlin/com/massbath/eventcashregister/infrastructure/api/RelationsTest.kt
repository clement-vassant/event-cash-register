package com.massbath.eventcashregister.infrastructure.api

import com.massbath.eventcashregister.domain.event.EventAction
import com.massbath.eventcashregister.domain.sale.SaleAction
import com.massbath.eventcashregister.domain.stand.StandAction
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import kotlin.reflect.KClass
import kotlin.reflect.full.memberProperties

/**
 * Each response lists its relations in a class of its own, so that the API description names them: an action of an
 * aggregate that no such class names would never reach the front.
 */
class RelationsTest {
    @Test
    fun `every action of an event has its relation on the event, on its menu items or on its stand setups to copy`() {
        assertThat(relationsOf(EventLinks::class, MenuItemLinks::class, StandSetupToCopyLinks::class)).containsAll(
            EventAction.entries.map {
                it.relation()
            },
        )
    }

    @Test
    fun `every action of a stand has its relation on the cash register or on the order total`() {
        assertThat(relationsOf(CashRegisterLinks::class, OrderLinks::class)).containsAll(StandAction.entries.map { it.relation() })
    }

    // Cups are returned apart from the order: the screen shows the returned cups when the cash register carries this link.
    @Test
    fun `the action to return cups has its relation on the cash register`() {
        assertThat(relationsOf(CashRegisterLinks::class)).contains(StandAction.RETURN_CUPS.relation())
    }

    @Test
    fun `every action of a sale has its relation on the sale, just recorded or listed`() {
        assertThat(relationsOf(SaleLinks::class, ListedSaleLinks::class)).containsAll(SaleAction.entries.map { it.relation() })
    }

    private fun relationsOf(vararg links: KClass<*>): List<String> = links.flatMap { it.memberProperties.map { property -> property.name } }

    // ADD_A_MENU_ITEM is the relation addAMenuItem, the name of the use case it stands for.
    private fun Enum<*>.relation(): String =
        name
            .lowercase()
            .split('_')
            .mapIndexed { index, word -> if (index == 0) word else word.replaceFirstChar(Char::uppercaseChar) }
            .joinToString("")
}
