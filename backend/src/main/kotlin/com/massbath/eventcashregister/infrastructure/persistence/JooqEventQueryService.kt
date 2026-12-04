package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.EventStatus
import com.massbath.eventcashregister.application.preparation.EventSummaryView
import com.massbath.eventcashregister.domain.organization.OrganizationId
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import org.jooq.DSLContext
import org.jooq.impl.DSL.`when`
import org.jooq.impl.DSL.castNull
import org.jooq.impl.DSL.collation
import org.jooq.impl.DSL.quotedName
import org.springframework.stereotype.Component
import java.time.LocalDate

@Component
class JooqEventQueryService(
    private val dsl: DSLContext,
) : EventQueryService {
    override fun findEventsOf(
        organization: OrganizationId,
        today: LocalDate,
    ): List<EventSummaryView> {
        val isPast = EVENT.DATE.lt(today)
        return dsl
            .select(EVENT.ID, EVENT.NAME, EVENT.DATE, EVENT.STATUS)
            .from(EVENT)
            .where(EVENT.ORGANIZATION_ID.eq(organization.value))
            .orderBy(
                `when`(isPast, 1).otherwise(0),
                `when`(isPast, castNull(EVENT.DATE)).otherwise(EVENT.DATE).asc(),
                `when`(isPast, EVENT.DATE).otherwise(castNull(EVENT.DATE)).desc(),
                // The order the in-memory adapter can reproduce: code point by code point, whatever the database's locale.
                EVENT.NAME.collate(collation(quotedName("C"))),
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
            else -> error("Unknown event status $this")
        }
}
