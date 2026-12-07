package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository

/**
 * A repository where another organizer can be set to save a change of the event right after the next read,
 * so that the change being made from that read is refused. Until then it only passes through to [events].
 */
class AnotherOrganizerEventRepository(
    private val events: EventRepository,
) : EventRepository {
    private var changeAfterNextRead: ((Event) -> Event)? = null

    fun changeTheEventAfterTheNextRead(change: (Event) -> Event) {
        changeAfterNextRead = change
    }

    fun stayIdle() {
        changeAfterNextRead = null
    }

    // Not delegated with `by`: getBy, getInPreparation and getOpen must read through the findBy below.
    override fun save(event: Event) = events.save(event)

    override fun findBy(
        id: EventId,
        association: AssociationId,
    ): Event? =
        events.findBy(id, association)?.also { read ->
            changeAfterNextRead?.let { change ->
                changeAfterNextRead = null
                // A failure of this fake must not pass for the refusal under test.
                runCatching { events.save(change(read)) }
                    .onFailure { error("The change of the other organizer could not be saved: $it") }
            }
        }

    // A volunteer only reads the event: the other organizer has nothing to change after this read.
    override fun findBy(id: EventId): Event? = events.findBy(id)
}
