package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensureNotNull
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.MenuError
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository

internal fun EventRepository.change(
    id: EventId,
    change: (EventInPreparation) -> Either<MenuError, EventInPreparation>,
): Either<MenuError, Unit> =
    either {
        val changed =
            // Exhaustive on purpose: each new state of the event will have to say whether its menu can still change.
            when (val event = ensureNotNull(findBy(id)) { EventNotFound }) {
                is EventInPreparation -> change(event).bind()
            }
        save(changed).bind()
    }
