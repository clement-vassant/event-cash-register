package com.massbath.eventcashregister.domain.cupreturn

import com.massbath.eventcashregister.domain.error.CupReturnAlreadyRecorded
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity
import java.time.Instant

/**
 * Reusable cups a customer brought back to the counter of an event, refunded in cash at the cup deposit of the stand.
 * It is tied to no sale: a cup does not tell how its deposit was paid.
 */
@AggregateRoot
@ConsistentCopyVisibility
data class CupReturn private constructor(
    @field:Identity val id: CupReturnId,
    val eventId: EventId,
    val cups: ReturnedCups,
    val cupDeposit: CupDeposit,
    val returnedAt: Instant,
) {
    val refund: Money get() = cups * cupDeposit

    /**
     * Judges [cupReturn], made under the id of this cup return already recorded: it is this cup return refunded again, which
     * answers itself with the time it was first recorded at, or it is refused.
     */
    fun replayedBy(cupReturn: CupReturn): CupReturn = if (isSameReturnAs(cupReturn)) this else throw CupReturnAlreadyRecorded()

    // Whenever it was made: the phone refunds returned cups again when the answer of the first refund was lost.
    private fun isSameReturnAs(other: CupReturn): Boolean = this == other.copy(returnedAt = returnedAt)

    companion object {
        internal fun of(
            id: CupReturnId,
            eventId: EventId,
            cups: ReturnedCups,
            cupDeposit: CupDeposit,
            returnedAt: Instant,
        ): CupReturn = CupReturn(id, eventId, cups, cupDeposit, returnedAt)

        fun hydrate(
            id: CupReturnId,
            eventId: EventId,
            cups: ReturnedCups,
            cupDeposit: CupDeposit,
            returnedAt: Instant,
        ): CupReturn = CupReturn(id, eventId, cups, cupDeposit, returnedAt)
    }
}
