package com.massbath.eventcashregister.domain.stand

import com.massbath.eventcashregister.domain.event.EventId
import org.jmolecules.architecture.hexagonal.SecondaryPort
import java.time.Instant

/** The wrong volunteer access codes typed for each cash register, so that guessing the code takes too long to be worth it. */
@SecondaryPort
interface WrongAccessCodes {
    /** The wrong codes typed for [event] from every phone strictly after [since]. */
    fun countSince(
        event: EventId,
        since: Instant,
    ): Int

    /** The wrong codes typed for [event] on [device] strictly after [since]. */
    fun countSince(
        event: EventId,
        device: VolunteerDevice,
        since: Instant,
    ): Int

    fun record(
        event: EventId,
        device: VolunteerDevice,
        at: Instant,
    )
}
