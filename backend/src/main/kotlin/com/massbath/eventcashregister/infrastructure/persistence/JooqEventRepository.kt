package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.event.VolunteerAccessCode
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.MENU_ITEM
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.EventRecord
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.MenuItemRecord
import org.jooq.Condition
import org.jooq.DSLContext
import org.jooq.impl.DSL
import org.springframework.stereotype.Component

internal const val IN_PREPARATION = "IN_PREPARATION"
internal const val OPEN = "OPEN"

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
    ): Event? = findWhere(id, EVENT.ASSOCIATION_ID.eq(association.value))

    override fun findBy(id: EventId): Event? = findWhere(id, DSL.noCondition())

    private fun findWhere(
        id: EventId,
        condition: Condition,
    ): Event? =
        dsl.transactionResult { configuration ->
            val tx = configuration.dsl()
            val record =
                tx
                    .selectFrom(EVENT)
                    .where(EVENT.ID.eq(id.value))
                    .and(condition)
                    .fetchOne() ?: return@transactionResult null
            val items =
                tx
                    .selectFrom(MENU_ITEM)
                    .where(MENU_ITEM.EVENT_ID.eq(id.value))
                    .orderBy(MENU_ITEM.POSITION)
                    .fetch()
            record.toEvent(items)
        }

    private fun Event.toRecord(): EventRecord =
        EventRecord().apply {
            this.id = this@toRecord.id.value
            this.associationId = association.value
            this.name = this@toRecord.name.value
            this.date = this@toRecord.date.value
            this.cashFloatCents = cashFloat.amount.cents
            this.volunteerAccessCode = accessCode.value
            this.status =
                when (this@toRecord) {
                    is EventInPreparation -> IN_PREPARATION
                    is OpenEvent -> OPEN
                }
            this.cupDepositCents = cupDeposit.amount.cents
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

    private fun EventRecord.toEvent(items: List<MenuItemRecord>): Event {
        val id = EventId(id!!)
        val association = AssociationId(associationId!!)
        val name = EventName.hydrate(name!!)
        val date = EventDate(date!!)
        val cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents!!))
        val accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode!!)
        val cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents!!))
        val version = version!!
        val menu = Menu.hydrate(items.associate { MenuItemId(it.id!!) to it.toMenuItem() })
        return when (status) {
            IN_PREPARATION ->
                EventInPreparation.hydrate(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, version)
            OPEN -> OpenEvent.hydrate(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, version)
            else -> error("Unknown event status $status for event $id")
        }
    }

    private fun MenuItemRecord.toMenuItem(): MenuItem =
        MenuItem(
            name = MenuItemName.hydrate(name!!),
            category = Category.valueOf(category!!),
            price = Price.hydrate(Money.ofCents(priceCents!!)),
        )
}
