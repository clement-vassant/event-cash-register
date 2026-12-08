package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.Stand
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jooq.DSLContext
import org.jooq.impl.DSL
import org.springframework.stereotype.Component

@Component
class JooqStandRepository(
    private val dsl: DSLContext,
) : StandRepository {
    override fun findBy(id: EventId): Stand? = dsl.findEventWhere(id, DSL.noCondition())?.let(Stand::of)
}
