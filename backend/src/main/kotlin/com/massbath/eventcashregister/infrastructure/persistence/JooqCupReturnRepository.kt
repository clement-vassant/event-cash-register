package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository
import com.massbath.eventcashregister.domain.cupreturn.CupReturns
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.CUP_RETURN
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.CupReturnRecord
import org.jooq.DSLContext
import org.springframework.stereotype.Component
import java.time.ZoneOffset

@Component
class JooqCupReturnRepository(
    private val dsl: DSLContext,
) : CupReturnRepository {
    // The same cup return sent twice at once: the second insert waits on the primary key until the first commits, then inserts nothing.
    override fun save(cupReturn: CupReturn) {
        dsl
            .insertInto(CUP_RETURN)
            .set(cupReturn.toRecord())
            .onConflictDoNothing()
            .execute()
    }

    override fun find(id: CupReturnId): CupReturn? =
        dsl
            .selectFrom(CUP_RETURN)
            .where(CUP_RETURN.ID.eq(id.value))
            .fetchOne()
            ?.toCupReturn()

    override fun allOf(eventId: EventId): CupReturns =
        CupReturns.hydrate(
            dsl
                .selectFrom(CUP_RETURN)
                .where(CUP_RETURN.EVENT_ID.eq(eventId.value))
                .fetch()
                .map { it.toCupReturn() },
        )

    private fun CupReturn.toRecord(): CupReturnRecord =
        CupReturnRecord().apply {
            this.id = this@toRecord.id.value
            this.eventId = this@toRecord.eventId.value
            this.cups = this@toRecord.cups.value
            this.cupDepositCents = cupDeposit.amount.cents
            this.returnedAt = this@toRecord.returnedAt.atOffset(ZoneOffset.UTC)
        }

    private fun CupReturnRecord.toCupReturn(): CupReturn =
        CupReturn.hydrate(
            id = CupReturnId(id!!),
            eventId = EventId(eventId!!),
            cups = ReturnedCups.hydrate(cups!!),
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents!!)),
            returnedAt = returnedAt!!.toInstant(),
        )
}
