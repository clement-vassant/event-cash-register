package com.massbath.eventcashregister.infrastructure.persistence

import arrow.core.Either
import arrow.core.left
import arrow.core.right
import com.massbath.eventcashregister.domain.error.EventChangedMeanwhile
import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.ClosedEvent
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
import org.jooq.DSLContext
import org.springframework.stereotype.Component

internal const val IN_PREPARATION = "IN_PREPARATION"
internal const val OPEN = "OPEN"
internal const val CLOSED = "CLOSED"

// The event is saved whole, menu included: there is no repository for a menu item on its own.
@Component
class JooqEventRepository(
    private val dsl: DSLContext,
) : EventRepository {
    override fun save(event: Event): Either<EventChangedMeanwhile, Unit> =
        dsl.transactionResult { configuration ->
            val tx = configuration.dsl()
            if (!tx.saveEventRow(event)) return@transactionResult EventChangedMeanwhile.left()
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
            Unit.right()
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

    override fun findBy(id: EventId): Event? {
        val record =
            dsl
                .selectFrom(EVENT)
                .where(EVENT.ID.eq(id.value))
                .forUpdate()
                .fetchOne() ?: return null
        val items =
            dsl
                .selectFrom(MENU_ITEM)
                .where(MENU_ITEM.EVENT_ID.eq(id.value))
                .orderBy(MENU_ITEM.POSITION)
                .fetch()
        return record.toEvent(items)
    }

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
                    version,
                )
            is OpenEvent -> EventRecord(id.value, name.value, date.value, cashFloat.amount.cents, accessCode.value, OPEN, version)
            is ClosedEvent -> EventRecord(id.value, name.value, date.value, cashFloat.amount.cents, accessCode.value, CLOSED, version)
        }

    private fun Event.menuItemRecords(): List<MenuItemRecord> {
        val soldOut = (this as? OpenEvent)?.soldOut.orEmpty()
        return menu.items.entries.mapIndexed { position, (itemId, item) ->
            MenuItemRecord().apply {
                this.id = itemId.value
                this.eventId = this@menuItemRecords.id.value
                this.position = position
                this.name = item.name.value
                this.category = item.category.name
                this.priceCents = item.price.amount.cents
                this.servedInCup = item.servedInCup
                this.soldOut = itemId in soldOut
            }
        }
    }

    private fun EventRecord.toEvent(items: List<MenuItemRecord>): Event {
        val id = EventId(id!!)
        val name = EventName.hydrate(name!!)
        val date = EventDate(date!!)
        val cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents!!))
        val accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode!!)
        val version = version!!
        val menu = Menu.hydrate(items.associate { MenuItemId(it.id!!) to it.toMenuItem() })
        return when (status) {
            IN_PREPARATION -> EventInPreparation.hydrate(id, name, date, cashFloat, accessCode, menu, version)
            OPEN -> {
                val soldOut = items.filter { it.soldOut!! }.map { MenuItemId(it.id!!) }.toSet()
                OpenEvent.hydrate(id, name, date, cashFloat, accessCode, menu, soldOut, version)
            }
            CLOSED -> ClosedEvent.hydrate(id, name, date, cashFloat, accessCode, menu, version)
            else -> error("Unknown event status $status for event $id")
        }
    }

    private fun MenuItemRecord.toMenuItem(): MenuItem =
        MenuItem(
            name = MenuItemName.hydrate(name!!),
            category = Category.valueOf(category!!),
            price = Price.hydrate(Money.ofCents(priceCents!!)),
            servedInCup = servedInCup!!,
        )
}
