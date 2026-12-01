package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.VolunteerAccessCode
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.EventRecord
import org.jooq.DSLContext
import org.springframework.stereotype.Component

internal const val IN_PREPARATION = "IN_PREPARATION"

@Component
class JooqEventRepository(
    private val dsl: DSLContext,
) : EventRepository {
    override fun save(event: Event) {
        val record = event.toRecord()
        dsl
            .insertInto(EVENT)
            .set(record)
            .onConflict(EVENT.ID)
            .doUpdate()
            .set(record)
            .execute()
    }

    override fun findBy(id: EventId): Event? =
        dsl
            .selectFrom(EVENT)
            .where(EVENT.ID.eq(id.value))
            .fetchOne()
            ?.toEvent()

    private fun Event.toRecord(): EventRecord =
        when (this) {
            is EventInPreparation ->
                EventRecord(
                    id.value,
                    name.value,
                    date.value,
                    cashFloat.amount.cents,
                    accessCode.value,
                    IN_PREPARATION,
                )
        }

    private fun EventRecord.toEvent(): Event =
        when (status) {
            IN_PREPARATION ->
                EventInPreparation.hydrate(
                    id = EventId(id!!),
                    name = EventName.hydrate(name!!),
                    date = EventDate(date!!),
                    cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents!!)),
                    accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode!!),
                    menu = Menu.empty(),
                )
            else -> error("Unknown event status $status for event $id")
        }
}
