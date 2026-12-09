package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.EventSummary
import com.massbath.eventcashregister.domain.event.MyEvents
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import org.jooq.DSLContext
import org.springframework.stereotype.Component

@Component
class JooqEventQueryService(
    private val dsl: DSLContext,
) : EventQueryService {
    override fun findEventsOf(association: AssociationId): MyEvents =
        MyEvents.hydrate(
            dsl
                .select(EVENT.ID, EVENT.NAME, EVENT.DATE, EVENT.STATUS)
                .from(EVENT)
                .where(EVENT.ASSOCIATION_ID.eq(association.value))
                .fetch { record ->
                    EventSummary(
                        id = EventId(record[EVENT.ID]!!),
                        name = EventName.hydrate(record[EVENT.NAME]!!),
                        date = EventDate(record[EVENT.DATE]!!),
                        status = record[EVENT.STATUS]!!.toEventStatus(),
                    )
                },
        )

    private fun String.toEventStatus(): EventStatus =
        when (this) {
            IN_PREPARATION -> EventStatus.IN_PREPARATION
            OPEN -> EventStatus.OPEN
            else -> error("Unknown event status $this")
        }
}
