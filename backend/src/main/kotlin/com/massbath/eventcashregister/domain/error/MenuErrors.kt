package com.massbath.eventcashregister.domain.error

import com.massbath.eventcashregister.domain.event.MenuItemId

class EmptyMenuItemName : RejectedException("The name of a menu item cannot be empty.")

class MenuItemNameTooLong(
    maxLength: Int,
) : RejectedException("The name of a menu item cannot be longer than $maxLength characters.")

class InvalidPrice : RejectedException("The price of a menu item must be above zero.")

class MenuItemNameAlreadyTaken : ConflictException("Another item of the menu already has this name.")

class MenuItemNotFound(
    id: MenuItemId,
) : NotFoundException("The menu has no item with the id ${id.value}.")

class EmptyMenu : ConflictException("The stand cannot open with an empty menu.")

class MenuNotEmpty : ConflictException("A stand setup is copied only into an empty menu.")

class NothingToCopy : ConflictException("The event copied from has no item on its menu.")
