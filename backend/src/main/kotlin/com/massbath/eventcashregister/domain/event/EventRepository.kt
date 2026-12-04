package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface EventRepository {
    // Optimistic locking: a save only goes through if the stored event is the version this one was changed from,
    // otherwise it throws EventChangedMeanwhile.
    fun save(event: Event)

    /** The event, if it belongs to [organization]: another organization's event is out of reach, as if it did not exist. */
    fun findBy(
        id: EventId,
        organization: OrganizationId,
    ): Event?

    fun getBy(
        id: EventId,
        organization: OrganizationId,
    ): Event = findBy(id, organization) ?: throw EventNotFound(id)

    /** The event to change, as long as it can still be prepared. */
    fun getInPreparation(
        id: EventId,
        organization: OrganizationId,
    ): EventInPreparation =
        // Exhaustive on purpose: each new state of the event will have to say whether it can still be prepared.
        when (val event = getBy(id, organization)) {
            is EventInPreparation -> event
        }
}
