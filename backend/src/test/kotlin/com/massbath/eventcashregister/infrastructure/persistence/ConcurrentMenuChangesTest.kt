package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.coffee
import com.massbath.eventcashregister.domain.event.MenuFixtures.crepe
import com.massbath.eventcashregister.domain.event.MenuFixtures.lemonade
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.addMenuItem
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.transaction.support.TransactionTemplate
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

class ConcurrentMenuChangesTest : PostgresTest() {
    @Autowired
    private lateinit var events: JooqEventRepository

    @Autowired
    private lateinit var transactions: TransactionTemplate

    private fun addInTransaction(
        event: EventInPreparation,
        id: MenuItemId,
        item: MenuItem,
        beforeSave: () -> Unit = {},
    ) = transactions.executeWithoutResult {
        val reloaded = events.findBy(event.id)!!
        beforeSave()
        events.save(reloaded.addMenuItem(id, item).getOrNull()!!)
    }

    @Test
    fun `should keep both items when two organizers add one at the same time`() {
        // Given
        val coffeeId = MenuItemId.generate()
        val lemonadeId = MenuItemId.generate()
        val crepeId = MenuItemId.generate()
        val event = villageFairInPreparation(menu = menuOf(coffeeId to coffee)).also(events::save)
        val firstHasRead = CountDownLatch(1)
        val firstMaySave = CountDownLatch(1)

        // When the second organizer adds an item while the first one has read the menu but not saved yet
        val first =
            thread {
                addInTransaction(event, lemonadeId, lemonade) {
                    firstHasRead.countDown()
                    firstMaySave.await(5, TimeUnit.SECONDS)
                }
            }
        firstHasRead.await(5, TimeUnit.SECONDS)
        val second = thread { addInTransaction(event, crepeId, crepe) }
        // Leaves the second organizer time to overwrite the menu, should nothing hold it back.
        second.join(500)
        firstMaySave.countDown()
        first.join(5_000)
        second.join(5_000)

        // Then
        val menu = (events.findBy(event.id) as EventInPreparation).menu
        assertThat(menu.items.keys).containsExactlyInAnyOrder(coffeeId, lemonadeId, crepeId)
    }
}
