package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.EventStatus
import com.massbath.eventcashregister.domain.event.EventSummary
import com.massbath.eventcashregister.domain.event.MyEvents
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.StandSetupToCopy
import com.massbath.eventcashregister.domain.event.StandSetupsToCopy
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.MENU_ITEM
import org.jooq.DSLContext
import org.jooq.impl.DSL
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
                        status = EventStatus.valueOf(record[EVENT.STATUS]!!),
                    )
                },
        )

    override fun findStandSetupsToCopyOf(association: AssociationId): StandSetupsToCopy {
        val menuItemCount = DSL.count(MENU_ITEM.ID)
        return StandSetupsToCopy.hydrate(
            dsl
                .select(EVENT.ID, EVENT.NAME, EVENT.DATE, EVENT.STATUS, EVENT.CUP_DEPOSIT_CENTS, EVENT.PAYMENT_TERMINAL, menuItemCount)
                .from(EVENT)
                .leftJoin(MENU_ITEM)
                .on(MENU_ITEM.EVENT_ID.eq(EVENT.ID))
                .where(EVENT.ASSOCIATION_ID.eq(association.value))
                .groupBy(EVENT.ID)
                .fetch { record ->
                    StandSetupToCopy(
                        event =
                            EventSummary(
                                id = EventId(record[EVENT.ID]!!),
                                name = EventName.hydrate(record[EVENT.NAME]!!),
                                date = EventDate(record[EVENT.DATE]!!),
                                status = EventStatus.valueOf(record[EVENT.STATUS]!!),
                            ),
                        menuItemCount = record[menuItemCount],
                        cupDeposit = CupDeposit.hydrate(Money.ofCents(record[EVENT.CUP_DEPOSIT_CENTS]!!)),
                        paymentTerminal = PaymentTerminal.valueOf(record[EVENT.PAYMENT_TERMINAL]!!),
                    )
                },
        )
    }
}
