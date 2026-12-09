package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository

class InMemoryCupReturnRepository : CupReturnRepository {
    private val cupReturns = linkedMapOf<CupReturnId, CupReturn>()

    // As the insert of the database, which skips an id already taken. Synchronized as the database is transactional:
    // the same returned cups refunded twice at once are recorded once.
    @Synchronized
    override fun save(cupReturn: CupReturn) {
        if (cupReturn.id !in cupReturns) cupReturns[cupReturn.id] = cupReturn
    }

    @Synchronized
    override fun find(id: CupReturnId): CupReturn? = cupReturns[id]

    /** Every recorded cup return, in the order they were recorded: what the tests check once the use case has run. */
    @Synchronized
    fun all(): List<CupReturn> = cupReturns.values.toList()
}
