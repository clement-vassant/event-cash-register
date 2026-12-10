package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.error.EventNotFound
import com.massbath.eventcashregister.domain.error.EventNotOpen
import com.massbath.eventcashregister.domain.error.StandClosed
import com.massbath.eventcashregister.domain.event.EventId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface StandRepository {
    /**
     * The stand of the event, whatever its association: a volunteer has none.
     * The volunteer access code stands as the proof instead, checked by the open stand itself.
     */
    fun findBy(id: EventId): Stand?

    /** The stand open for service, for the cash register of its volunteers. */
    fun getOpen(id: EventId): OpenStand =
        // Exhaustive on purpose: each new state of the stand will have to say whether its cash register is open.
        when (val stand = findBy(id) ?: throw EventNotFound(id)) {
            is StandNotYetOpen -> throw EventNotOpen()
            is OpenStand -> stand
            is ClosedStand -> throw StandClosed()
        }
}
