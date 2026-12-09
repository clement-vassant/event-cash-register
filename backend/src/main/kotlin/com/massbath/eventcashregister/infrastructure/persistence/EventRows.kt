package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.Category
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.Event
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.Menu
import com.massbath.eventcashregister.domain.event.MenuItem
import com.massbath.eventcashregister.domain.event.MenuItemId
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.OpenEvent
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.event.VolunteerAccessCode
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.EVENT
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.MENU_ITEM
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.EventRecord
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.MenuItemRecord
import org.jooq.Condition
import org.jooq.DSLContext

// How an event is read from its rows: by the repository of the organizer and by the one of the stand.
internal fun DSLContext.findEventWhere(
    id: EventId,
    condition: Condition,
): Event? =
    transactionResult { configuration ->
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

private fun EventRecord.toEvent(items: List<MenuItemRecord>): Event {
    val id = EventId(id!!)
    val association = AssociationId(associationId!!)
    val name = EventName.hydrate(name!!)
    val date = EventDate(date!!)
    val cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents!!))
    val accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode!!)
    val cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents!!))
    val paymentTerminal =
        PaymentTerminal.entries.find { it.name == paymentTerminal }
            ?: error("Unknown payment terminal $paymentTerminal for event $id")
    val version = version!!
    val menu = Menu.hydrate(items.associate { MenuItemId(it.id!!) to it.toMenuItem() })
    return when (status) {
        IN_PREPARATION ->
            EventInPreparation.hydrate(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
        OPEN -> OpenEvent.hydrate(id, association, name, date, cashFloat, accessCode, menu, cupDeposit, paymentTerminal, version)
        else -> error("Unknown event status $status for event $id")
    }
}

private fun MenuItemRecord.toMenuItem(): MenuItem =
    MenuItem(
        name = MenuItemName.hydrate(name!!),
        category = Category.valueOf(category!!),
        price = Price.hydrate(Money.ofCents(priceCents!!)),
    )
