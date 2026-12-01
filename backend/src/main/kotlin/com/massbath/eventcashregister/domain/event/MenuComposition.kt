package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.left
import com.massbath.eventcashregister.domain.error.BarNotOpen
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.error.MenuNoLongerRevisable

// Extensions rather than members of Event: an open event has no "add an item" that would only ever refuse.

fun Event.addMenuItem(
    id: MenuItemId,
    item: MenuItem,
): Either<MenuError, EventInPreparation> =
    when (this) {
        is EventInPreparation -> addMenuItem(id, item)
        is OpenEvent, is ClosedEvent -> MenuNoLongerRevisable.left()
    }

fun Event.reviseMenuItem(
    id: MenuItemId,
    item: MenuItem,
): Either<MenuError, EventInPreparation> =
    when (this) {
        is EventInPreparation -> reviseMenuItem(id, item)
        is OpenEvent, is ClosedEvent -> MenuNoLongerRevisable.left()
    }

fun Event.removeMenuItem(id: MenuItemId): Either<MenuError, EventInPreparation> =
    when (this) {
        is EventInPreparation -> removeMenuItem(id)
        is OpenEvent, is ClosedEvent -> MenuNoLongerRevisable.left()
    }

fun Event.markItemSoldOut(id: MenuItemId): Either<MenuError, OpenEvent> =
    when (this) {
        is OpenEvent -> markItemSoldOut(id)
        is EventInPreparation, is ClosedEvent -> BarNotOpen.left()
    }

fun Event.putItemBackOnSale(id: MenuItemId): Either<MenuError, OpenEvent> =
    when (this) {
        is OpenEvent -> putItemBackOnSale(id)
        is EventInPreparation, is ClosedEvent -> BarNotOpen.left()
    }
