package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.withError
import arrow.core.raise.zipOrAccumulate
import com.massbath.eventcashregister.domain.error.InvalidMenuItem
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
        ): Either<InvalidMenuItem, MenuItem> =
            either {
                withError(::InvalidMenuItem) {
                    zipOrAccumulate(
                        { MenuItemName.create(name).bind() },
                        { Price.create(price).bind() },
                    ) { validName, validPrice -> MenuItem(validName, category, validPrice) }
                }
            }
    }
}
