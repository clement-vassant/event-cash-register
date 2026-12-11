package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventSummary
import com.massbath.eventcashregister.domain.event.MyEvents
import com.massbath.eventcashregister.domain.event.StandSetupToCopy
import com.massbath.eventcashregister.domain.event.StandSetupsToCopy

/** Reads the events saved in [events]. */
class InMemoryEventQueryService(
    private val events: InMemoryEventRepository,
) : EventQueryService {
    override fun findEventsOf(association: AssociationId): MyEvents =
        MyEvents.hydrate(events.all().filter { it.association == association }.map { it.toSummary() })

    override fun findStandSetupsToCopyOf(association: AssociationId): StandSetupsToCopy =
        StandSetupsToCopy.hydrate(
            events.all().filter { it.association == association }.map { event ->
                StandSetupToCopy(event.toSummary(), event.menu.items.size, event.cupDeposit, event.paymentTerminal)
            },
        )

    private fun Event.toSummary(): EventSummary = EventSummary(id, name, date, status)
}
