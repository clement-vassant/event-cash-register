package com.massbath.eventcashregister.domain.error

sealed interface MenuError

data object EmptyMenuItemName : MenuError

data object MenuItemNameTooLong : MenuError

data object InvalidPrice : MenuError

data object MenuItemNameAlreadyTaken : MenuError

data object MenuItemNotFound : MenuError

// Another organizer saved a change of the same event between the read and the save of this one.
data object EventChangedMeanwhile : MenuError
