package com.massbath.eventcashregister.domain.cupreturn

import com.massbath.eventcashregister.domain.event.EventId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import org.jmolecules.ddd.annotation.Repository

@Repository
@SecondaryPort
interface CupReturnRepository {
    /**
     * Records [cupReturn] unless a cup return is already recorded under its id: the first one stays, untouched, even when both
     * saves run at once. It judges nothing: the use case asks the cup return found under that id whether this one is that cup
     * return refunded again. One phone draws the id of each cup return, so the cup return has no version.
     */
    fun save(cupReturn: CupReturn)

    /** The cup return recorded under [id], whatever its event: a cup return id is taken once for all events. */
    fun find(id: CupReturnId): CupReturn?

    /** Every cup return recorded for the stand of [eventId], none of another event's. */
    fun allOf(eventId: EventId): CupReturns
}
