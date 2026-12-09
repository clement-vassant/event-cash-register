package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.cupreturn.CupReturn
import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.CUP_RETURN
import org.jooq.DSLContext
import org.springframework.beans.factory.annotation.Autowired
import java.time.Instant
import java.util.UUID

class JooqCupReturnRepositoryTest :
    PostgresTest(),
    CupReturnRepositoryContract {
    @Autowired
    private lateinit var jooqEventRepository: JooqEventRepository

    @Autowired
    private lateinit var jooqCupReturnRepository: JooqCupReturnRepository

    @Autowired
    private lateinit var dsl: DSLContext

    override val events: EventRepository get() = jooqEventRepository
    override val cupReturns: CupReturnRepository get() = jooqCupReturnRepository

    // The port only records and finds by id: the rows are read back here, column by column, whatever the Java types jOOQ maps them to.
    override fun recordedCupReturnsOf(event: EventId): List<CupReturn> =
        dsl
            .select(CUP_RETURN.ID, CUP_RETURN.CUPS, CUP_RETURN.CUP_DEPOSIT_CENTS, CUP_RETURN.RETURNED_AT)
            .from(CUP_RETURN)
            .where(CUP_RETURN.EVENT_ID.eq(event.value))
            .fetch()
            .map { row ->
                CupReturn.hydrate(
                    id = CupReturnId(row.get(CUP_RETURN.ID, UUID::class.java)),
                    eventId = event,
                    cups = ReturnedCups.hydrate(row.get(CUP_RETURN.CUPS, Int::class.javaObjectType)),
                    cupDeposit = CupDeposit.hydrate(Money.ofCents(row.get(CUP_RETURN.CUP_DEPOSIT_CENTS, Long::class.javaObjectType))),
                    returnedAt = row.get(CUP_RETURN.RETURNED_AT, Instant::class.java),
                )
            }
}
