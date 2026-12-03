package com.massbath.eventcashregister.domain.error

import arrow.core.NonEmptyList

sealed interface MenuError

// Every reason is listed, so that the form flags the name and the price at once.
data class InvalidMenuItem(
    val reasons: NonEmptyList<MenuItemInputError>,
) : MenuError

sealed interface MenuItemInputError

data object EmptyMenuItemName : MenuItemInputError

data object MenuItemNameTooLong : MenuItemInputError

data object InvalidPrice : MenuItemInputError

data object MenuItemNameAlreadyTaken : MenuError

data object MenuItemNotFound : MenuError
