package com.massbath.eventcashregister.domain.error

sealed interface MenuError

data object EmptyMenuItemName : MenuError

data object MenuItemNameTooLong : MenuError

data object InvalidPrice : MenuError

data object MenuItemNameAlreadyTaken : MenuError

data object MenuItemNotFound : MenuError
