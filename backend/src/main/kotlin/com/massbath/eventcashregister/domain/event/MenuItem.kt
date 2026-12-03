package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.checkAll
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
enum class Category { DRINK, FOOD }

@ValueObject
data class MenuItem(
    val name: MenuItemName,
    val category: Category,
    val price: Price,
) {
    companion object {
        // The name and the price are both reported when both are wrong, so that the form flags them at once.
        fun create(
            name: String,
            category: Category,
            price: Money,
        ): MenuItem =
            checkAll(
                { MenuItemName.create(name) },
                { Price.create(price) },
            ) { validName, validPrice -> MenuItem(validName, category, validPrice) }
    }
}
