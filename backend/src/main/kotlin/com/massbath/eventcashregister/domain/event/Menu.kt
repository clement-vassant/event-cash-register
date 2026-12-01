package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.Raise
import arrow.core.raise.either
import arrow.core.raise.ensure
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import org.jmolecules.ddd.annotation.ValueObject

// The order of the items is the order of addition: it is the order the till shows them in.
@ValueObject
@ConsistentCopyVisibility
data class Menu private constructor(
    val items: Map<MenuItemId, MenuItem>,
) {
    fun isEmpty(): Boolean = items.isEmpty()

    operator fun contains(id: MenuItemId): Boolean = id in items

    fun add(
        id: MenuItemId,
        item: MenuItem,
    ): Either<MenuError, Menu> =
        either {
            ensureNameIsFree(item.name, otherThan = null)
            Menu(LinkedHashMap(items).apply { put(id, item) })
        }

    fun revise(
        id: MenuItemId,
        item: MenuItem,
    ): Either<MenuError, Menu> =
        either {
            ensure(id in items) { MenuItemNotFound }
            // The item may keep its own name, or change only its case.
            ensureNameIsFree(item.name, otherThan = id)
            // Replacing the value of an existing key keeps its place in a LinkedHashMap.
            Menu(LinkedHashMap(items).apply { put(id, item) })
        }

    fun remove(id: MenuItemId): Either<MenuError, Menu> =
        either {
            ensure(id in items) { MenuItemNotFound }
            Menu(LinkedHashMap(items).apply { remove(id) })
        }

    private fun Raise<MenuError>.ensureNameIsFree(
        name: MenuItemName,
        otherThan: MenuItemId?,
    ) = ensure(items.none { (id, item) -> id != otherThan && item.name.isSameNameAs(name) }) { MenuItemNameAlreadyTaken }

    // The order is part of the menu, whereas two maps with the same entries are equal whatever their order.
    override fun equals(other: Any?): Boolean = other is Menu && items.entries.toList() == other.items.entries.toList()

    override fun hashCode(): Int = items.entries.toList().hashCode()

    companion object {
        fun empty(): Menu = Menu(emptyMap())

        fun hydrate(items: Map<MenuItemId, MenuItem>): Menu = Menu(LinkedHashMap(items))
    }
}
