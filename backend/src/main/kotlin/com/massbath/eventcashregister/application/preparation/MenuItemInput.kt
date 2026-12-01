package com.massbath.eventcashregister.application.preparation

import arrow.core.NonEmptyList
import arrow.core.raise.Raise
import arrow.core.raise.zipOrAccumulate
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.money.Money

// Errors are accumulated so that the form can flag the name and the price at once.
internal fun Raise<NonEmptyList<MenuError>>.menuItemOf(
    name: String,
    category: Category,
    priceCents: Long,
    servedInCup: Boolean,
): MenuItem =
    zipOrAccumulate(
        { MenuItemName.create(name).bind() },
        { Price.create(Money.ofCents(priceCents)).bind() },
    ) { itemName, price -> MenuItem(itemName, category, price, servedInCup) }
