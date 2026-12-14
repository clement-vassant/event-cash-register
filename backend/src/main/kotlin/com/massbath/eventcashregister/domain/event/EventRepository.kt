package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotInPreparation
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.StandClosed
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface EventRepository {
    // Optimistic locking: a save only goes through if the stored event is the version this one was changed from,
    // otherwise it throws EventChangedMeanwhile.
    fun save(event: Event)

    /** The event, if it belongs to [association]: another association's event is out of reach, as if it did not exist. */
    fun findBy(
        id: EventId,
        association: AssociationId,
    ): Event?

    fun getBy(
        id: EventId,
        association: AssociationId,
    ): Event = findBy(id, association) ?: throw EventNotFound(id)

    /** The event to change, as long as it can still be prepared. */
    fun getInPreparation(
        id: EventId,
        association: AssociationId,
    ): EventInPreparation =
        // Exhaustive on purpose: each new state of the event will have to say whether it can still be prepared.
        when (val event = getBy(id, association)) {
            is EventInPreparation -> event
            is OpenEvent, is ClosedEvent -> throw EventNotInPreparation()
        }

    /** The event whose stand is open for service. */
    fun getOpen(
        id: EventId,
        association: AssociationId,
    ): OpenEvent =
        // Exhaustive on purpose: each new state of the event will have to say whether its stand is open.
        when (val event = getBy(id, association)) {
            is EventInPreparation -> throw EventNotOpen()
            is OpenEvent -> event
            is ClosedEvent -> throw StandClosed()
        }

    /** The event whose stand opened, open or closed since. */
    fun getServed(
        id: EventId,
        association: AssociationId,
    ): ServedEvent =
        // Exhaustive on purpose: each new state of the event will have to say whether its stand opened.
        when (val event = getBy(id, association)) {
            is EventInPreparation -> throw EventNotOpen()
            is ServedEvent -> event
        }
}
