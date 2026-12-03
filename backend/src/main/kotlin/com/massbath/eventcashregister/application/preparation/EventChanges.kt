package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.left
import arrow.core.right
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository

/** The event to change, as long as it can still be prepared. */
internal fun EventRepository.findInPreparation(id: EventId): Either<EventNotFound, EventInPreparation> {
    val event = findBy(id) ?: return EventNotFound.left()
    // Exhaustive on purpose: each new state of the event will have to say whether it can still be prepared.
    return when (event) {
        is EventInPreparation -> event.right()
    }
}
