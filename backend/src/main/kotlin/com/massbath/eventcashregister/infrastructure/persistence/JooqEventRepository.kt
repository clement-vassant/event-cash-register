package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.event.ClosedEvent
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.MENU_ITEM
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.EventRecord
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.MenuItemRecord
import org.jooq.DSLContext
import org.springframework.stereotype.Component
import java.time.ZoneOffset

@Component
class JooqEventRepository(
    private val dsl: DSLContext,
) : EventRepository {
    override fun save(event: Event) {
        dsl.transaction { configuration ->
            val tx = configuration.dsl()
            if (!tx.saveEventRow(event)) throw EventChangedMeanwhile()
            // Removed items go first: a new item may take the name of a removed one, and the name is unique.
            tx
                .deleteFrom(MENU_ITEM)
                .where(MENU_ITEM.EVENT_ID.eq(event.id.value))
                .and(
                    MENU_ITEM.ID.notIn(
                        event.menu.items.keys
                            .map { it.value },
                    ),
                ).execute()
            event.menuItemRecords().forEach { item ->
                tx
                    .insertInto(MENU_ITEM)
                    .set(item)
                    .onConflict(MENU_ITEM.ID)
                    .doUpdate()
                    .set(item)
                    .execute()
            }
        }
    }

    // The row is written only if it is still the version this event was changed from; a new event must not exist yet.
    private fun DSLContext.saveEventRow(event: Event): Boolean {
        val record = event.toRecord()
        val written =
            if (event.version == 0L) {
                insertInto(EVENT).set(record).onConflictDoNothing().execute()
            } else {
                update(EVENT)
                    .set(record)
                    .where(EVENT.ID.eq(event.id.value))
                    .and(EVENT.VERSION.eq(event.version - 1))
                    .execute()
            }
        return written == 1
    }

    override fun findBy(
        id: EventId,
        association: AssociationId,
    ): Event? = dsl.findEventWhere(id, EVENT.ASSOCIATION_ID.eq(association.value))

    private fun Event.toRecord(): EventRecord =
        EventRecord().apply {
            this.id = this@toRecord.id.value
            this.associationId = association.value
            this.name = this@toRecord.name.value
            this.date = this@toRecord.date.value
            this.cashFloatCents = cashFloat.amount.cents
            this.volunteerAccessCode = accessCode.value
            this.status = this@toRecord.status.name
            this.closedAt =
                when (val event = this@toRecord) {
                    is EventInPreparation, is OpenEvent -> null
                    is ClosedEvent -> event.closedAt.atOffset(ZoneOffset.UTC)
                }
            this.cupDepositCents = cupDeposit.amount.cents
            this.paymentTerminal = this@toRecord.paymentTerminal.name
            this.version = this@toRecord.version
        }

    private fun Event.menuItemRecords(): List<MenuItemRecord> =
        menu.items.entries.mapIndexed { position, (itemId, item) ->
            MenuItemRecord().apply {
                this.id = itemId.value
                this.eventId = this@menuItemRecords.id.value
                this.position = position
                this.name = item.name.value
                this.category = item.category.name
                this.priceCents = item.price.amount.cents
            }
        }
}
