package com.massbath.eventcashregister.domain.error

sealed interface MenuError

data object EmptyMenuItemName : MenuError

data object MenuItemNameTooLong : MenuError

data object InvalidPrice : MenuError

data object MenuItemNameAlreadyTaken : MenuError

data object MenuItemNotFound : MenuError

// Adding, revising or removing an item: prices are frozen once the bar is open.
data object MenuNoLongerRevisable : MenuError

// Marking an item sold out, or back on sale, only makes sense while the bar serves.
data object BarNotOpen : MenuError

// Another organizer saved a change of the same event between the read and the save of this one.
data object EventChangedMeanwhile : MenuError
