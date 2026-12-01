package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.EventStatus
import com.massbath.eventcashregister.application.preparation.EventView
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import org.jooq.DSLContext
import org.springframework.stereotype.Component
import java.util.UUID

@Component
class JooqEventQueryService(
    private val dsl: DSLContext,
) : EventQueryService {
    override fun findEvent(id: UUID): EventView? =
        dsl
            .selectFrom(EVENT)
            .where(EVENT.ID.eq(id))
            .fetchOne()
            ?.let {
                EventView(
                    id = it.id!!,
                    name = it.name!!,
                    date = it.date!!,
                    cashFloatCents = it.cashFloatCents!!,
                    volunteerAccessCode = it.volunteerAccessCode!!,
                    status = EventStatus.valueOf(it.status!!),
                    menu = emptyList(),
                )
            }
}
