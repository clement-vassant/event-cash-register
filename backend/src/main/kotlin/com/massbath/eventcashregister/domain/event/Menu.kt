package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.MenuItemNameAlreadyTaken
import com.massbath.eventcashregister.domain.error.MenuItemNotFound
import com.massbath.eventcashregister.domain.error.NothingToCopy
import org.jmolecules.ddd.annotation.ValueObject

// The order of the items is the order of addition: it is the order the till shows them in.
@ValueObject
@ConsistentCopyVisibility
data class Menu private constructor(
    val items: Map<MenuItemId, MenuItem>,
) {
    fun add(
        id: MenuItemId,
        item: MenuItem,
    ): Menu {
        ensureNameIsFree(item.name, otherThan = null)
        return Menu(LinkedHashMap(items).apply { put(id, item) })
    }

    fun revise(
        id: MenuItemId,
        item: MenuItem,
    ): Menu {
        ensureContains(id)
        // The item may keep its own name, or change only its case.
        ensureNameIsFree(item.name, otherThan = id)
        // Replacing the value of an existing key keeps its place in a LinkedHashMap.
        return Menu(LinkedHashMap(items).apply { put(id, item) })
    }

    fun remove(id: MenuItemId): Menu {
        ensureContains(id)
        return Menu(LinkedHashMap(items).apply { remove(id) })
    }

    fun isEmpty(): Boolean = items.isEmpty()

    /** The same items, in the same order, each under an id of its own: an item belongs to one menu only. */
    fun copied(): Menu {
        if (isEmpty()) throw NothingToCopy()
        return Menu(items.values.associateByTo(LinkedHashMap(), { MenuItemId.generate() }))
    }

    fun itemFor(id: MenuItemId): MenuItem = items[id] ?: throw MenuItemNotFound(id)

    private fun ensureContains(id: MenuItemId) {
        if (id !in items) throw MenuItemNotFound(id)
    }

    private fun ensureNameIsFree(
        name: MenuItemName,
        otherThan: MenuItemId?,
    ) {
        if (items.any { (id, item) -> id != otherThan && item.name.isSameNameAs(name) }) throw MenuItemNameAlreadyTaken()
    }

    // The order is part of the menu, whereas two maps with the same entries are equal whatever their order.
    override fun equals(other: Any?): Boolean = other is Menu && items.entries.toList() == other.items.entries.toList()

    override fun hashCode(): Int = items.entries.toList().hashCode()

    companion object {
        fun empty(): Menu = Menu(emptyMap())

        fun hydrate(items: Map<MenuItemId, MenuItem>): Menu = Menu(LinkedHashMap(items))
    }
}
