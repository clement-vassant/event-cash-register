package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository

/** The event to change, as long as it can still be prepared. */
internal fun EventRepository.findInPreparation(id: EventId): EventInPreparation {
    val event = findBy(id) ?: throw EventNotFound(id)
    // Exhaustive on purpose: each new state of the event will have to say whether it can still be prepared.
    return when (event) {
        is EventInPreparation -> event
    }
}
