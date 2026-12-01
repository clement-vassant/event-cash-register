package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.application.preparation.EventStatus
import com.massbath.eventcashregister.application.preparation.EventView
import com.massbath.eventcashregister.application.preparation.MenuItemView
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.MENU_ITEM
import org.jooq.DSLContext
import org.springframework.stereotype.Component
import java.util.UUID

@Component
class JooqEventQueryService(
    private val dsl: DSLContext,
) : EventQueryService {
    override fun findEvent(id: UUID): EventView? {
        val event = dsl.selectFrom(EVENT).where(EVENT.ID.eq(id)).fetchOne() ?: return null
        val menu =
            dsl
                .selectFrom(MENU_ITEM)
                .where(MENU_ITEM.EVENT_ID.eq(id))
                .orderBy(MENU_ITEM.POSITION)
                .fetch { item ->
                    MenuItemView(
                        id = item.id!!,
                        name = item.name!!,
                        category = item.category!!,
                        priceCents = item.priceCents!!,
                        servedInCup = item.servedInCup!!,
                        soldOut = item.soldOut!!,
                    )
                }
        return EventView(
            id = event.id!!,
            name = event.name!!,
            date = event.date!!,
            cashFloatCents = event.cashFloatCents!!,
            volunteerAccessCode = event.volunteerAccessCode!!,
            status = EventStatus.valueOf(event.status!!),
            menu = menu,
        )
    }
}
