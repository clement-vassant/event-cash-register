package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject

@ValueObject
enum class Category { DRINK, FOOD }

// Every field is already a validated value: the item itself has nothing left to check.
@ValueObject
data class MenuItem(
    val name: MenuItemName,
    val category: Category,
    val price: Price,
    val servedInCup: Boolean,
)
