package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.EventStatus
import com.massbath.eventcashregister.application.preparation.EventSummaryView
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import org.jooq.DSLContext
import org.jooq.impl.DSL
import org.springframework.stereotype.Component
import java.time.LocalDate

@Component
class JooqEventQueryService(
    private val dsl: DSLContext,
) : EventQueryService {
    override fun findEventsOf(
        association: AssociationId,
        today: LocalDate,
    ): List<EventSummaryView> {
        val isPast = EVENT.DATE.lt(today)
        return dsl
            .select(EVENT.ID, EVENT.NAME, EVENT.DATE, EVENT.STATUS)
            .from(EVENT)
            .where(EVENT.ASSOCIATION_ID.eq(association.value))
            .orderBy(
                DSL.`when`(isPast, 1).otherwise(0),
                DSL.`when`(isPast, DSL.castNull(EVENT.DATE)).otherwise(EVENT.DATE).asc(),
                DSL.`when`(isPast, EVENT.DATE).otherwise(DSL.castNull(EVENT.DATE)).desc(),
                // The order the in-memory adapter can reproduce: code point by code point, whatever the database's locale.
                EVENT.NAME.collate(DSL.collation(DSL.quotedName("C"))),
                EVENT.ID,
            ).fetch { record ->
                EventSummaryView(
                    id = record[EVENT.ID]!!,
                    name = record[EVENT.NAME]!!,
                    date = record[EVENT.DATE]!!,
                    status = record[EVENT.STATUS]!!.toEventStatus(),
                )
            }
    }

    private fun String.toEventStatus(): EventStatus =
        when (this) {
            IN_PREPARATION -> EventStatus.IN_PREPARATION
            OPEN -> EventStatus.OPEN
            else -> error("Unknown event status $this")
        }
}
