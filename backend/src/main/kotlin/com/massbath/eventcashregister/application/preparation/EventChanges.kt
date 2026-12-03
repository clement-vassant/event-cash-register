package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.left
import arrow.core.right
import com.massbath.eventcashregister.domain.error.EventChangeError
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository

/**
 * Reads the event, applies [change] and saves it. A change refused by the event itself is raised from [change]
 * (inlined, so it reaches the caller's `either` block); this function only adds the refusals of the read and the save.
 */
internal inline fun EventRepository.change(
    id: EventId,
    change: (EventInPreparation) -> EventInPreparation,
): Either<EventChangeError, Unit> {
    val event = findBy(id) ?: return EventNotFound.left()
    val changed =
        // Exhaustive on purpose: each new state of the event will have to say whether it can still change this way.
        when (event) {
            is EventInPreparation -> change(event)
        }
    return save(changed)
}

/** The event to change, as long as it can still be prepared. */
internal fun EventRepository.findInPreparation(id: EventId): Either<EventNotFound, EventInPreparation> {
    val event = findBy(id) ?: return EventNotFound.left()
    // Exhaustive on purpose: each new state of the event will have to say whether it can still be prepared.
    return when (event) {
        is EventInPreparation -> event.right()
    }
}
