package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensureNotNull
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

// Every change of an event follows the same steps: find it, let the domain change it, save it.
internal fun EventRepository.change(
    id: EventId,
    change: (Event) -> Either<MenuError, Event>,
): Either<MenuError, Unit> =
    either {
        val event = ensureNotNull(findBy(id)) { EventNotFound }
        save(change(event).bind()).bind()
    }
