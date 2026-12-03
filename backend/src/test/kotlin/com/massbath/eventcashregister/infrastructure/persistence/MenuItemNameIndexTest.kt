package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventFixtures.villageFairInPreparation
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuItem
import com.massbath.eventcashregister.domain.event.MenuFixtures.menuOf
import com.massbath.eventcashregister.domain.event.MenuItemId
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.dao.DataIntegrityViolationException

// The domain already refuses such a menu: the index is the last safety net, should a menu bypass it.
class MenuItemNameIndexTest : PostgresTest() {
    @Autowired
    private lateinit var events: JooqEventRepository

    @Test
    fun `should refuse two items of a menu whose names differ only by case`() {
        val event =
            villageFairInPreparation(
                menu = menuOf(MenuItemId.generate() to menuItem("Cola 33 cl"), MenuItemId.generate() to menuItem("cola 33 cl")),
            )

        assertThatThrownBy { events.save(event) }.isInstanceOf(DataIntegrityViolationException::class.java)
    }
}
