package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.flatMap
import arrow.core.left
import arrow.core.right
import com.massbath.eventcashregister.domain.error.EventChangeError
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository

internal fun EventRepository.change(
    id: EventId,
    change: (EventInPreparation) -> EventInPreparation,
): Either<EventChangeError, Unit> = findInPreparation(id).flatMap { save(change(it)) }

// Unlike other changes, a menu change can be refused by the event itself (a name already taken, an unknown item).
internal fun EventRepository.changeTheMenu(
    id: EventId,
    change: (EventInPreparation) -> Either<MenuError, EventInPreparation>,
): Either<MenuError, Unit> = findInPreparation(id).flatMap(change).flatMap(::save)

private fun EventRepository.findInPreparation(id: EventId): Either<EventChangeError, EventInPreparation> =
    // Exhaustive on purpose: each new state of the event will have to say whether it can still change this way.
    when (val event = findBy(id)) {
        null -> EventNotFound.left()
        is EventInPreparation -> event.right()
    }
