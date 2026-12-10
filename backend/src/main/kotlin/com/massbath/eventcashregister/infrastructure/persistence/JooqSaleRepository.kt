package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.event.Quantity
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.CancelledSale
import com.massbath.eventcashregister.domain.sale.PaidSale
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleLine
import com.massbath.eventcashregister.domain.sale.SaleRepository
import com.massbath.eventcashregister.domain.sale.Sales
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.SALE
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.SALE_LINE
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.SaleLineRecord
import com.massbath.eventcashregister.infrastructure.persistence.jooq.tables.records.SaleRecord
import org.jooq.DSLContext
import org.springframework.stereotype.Component
import java.time.ZoneOffset

@Component
class JooqSaleRepository(
    private val dsl: DSLContext,
) : SaleRepository {
    override fun save(sale: Sale) =
        when (sale) {
            is PaidSale -> record(sale)
            is CancelledSale -> cancel(sale)
        }

    override fun find(saleId: SaleId): Sale? = dsl.recordedSale(saleId)

    // Two queries whatever the number of sales: the lines of every sale of the event are read at once.
    override fun allOf(eventId: EventId): Sales =
        dsl.transactionResult { configuration ->
            val tx = configuration.dsl()
            val records =
                tx
                    .selectFrom(SALE)
                    .where(SALE.EVENT_ID.eq(eventId.value))
                    .orderBy(SALE.PAID_AT, SALE.ID)
                    .fetch()
            val linesBySale =
                tx
                    .select(SALE_LINE.asterisk())
                    .from(SALE_LINE)
                    .join(SALE)
                    .on(SALE.ID.eq(SALE_LINE.SALE_ID))
                    .where(SALE.EVENT_ID.eq(eventId.value))
                    .orderBy(SALE_LINE.SALE_ID, SALE_LINE.POSITION)
                    .fetchInto(SALE_LINE)
                    .groupBy { it.saleId!! }
            Sales.hydrate(records.map { it.toSale(linesBySale[it.id!!].orEmpty()) })
        }

    private fun record(sale: PaidSale) {
        dsl.transaction { configuration ->
            val tx = configuration.dsl()
            // The same payment sent twice at once: the second insert waits on the primary key until the first commits, then inserts
            // nothing, and its lines must not be inserted a second time.
            val inserted =
                tx
                    .insertInto(SALE)
                    .set(sale.toRecord())
                    .onConflictDoNothing()
                    .execute()
            if (inserted == 1) tx.batchInsert(sale.lineRecords()).execute()
        }
    }

    // A sale already cancelled keeps the time it was first cancelled at, even when two cancellations run at once.
    private fun cancel(sale: CancelledSale) {
        dsl
            .update(SALE)
            .set(SALE.CANCELLED_AT, sale.cancelledAt.atOffset(ZoneOffset.UTC))
            .where(SALE.ID.eq(sale.id.value))
            .and(SALE.CANCELLED_AT.isNull)
            .execute()
    }

    private fun DSLContext.recordedSale(id: SaleId): Sale? {
        val record = selectFrom(SALE).where(SALE.ID.eq(id.value)).fetchOne() ?: return null
        val lines =
            selectFrom(SALE_LINE)
                .where(SALE_LINE.SALE_ID.eq(id.value))
                .orderBy(SALE_LINE.POSITION)
                .fetch()
        return record.toSale(lines)
    }

    private fun PaidSale.toRecord(): SaleRecord =
        SaleRecord().apply {
            this.id = this@toRecord.id.value
            this.eventId = this@toRecord.eventId.value
            this.cups = this@toRecord.cups.value
            this.cupDepositCents = cupDeposit.amount.cents
            this.paymentMethod = this@toRecord.paymentMethod.name
            this.paidAt = this@toRecord.paidAt.atOffset(ZoneOffset.UTC)
        }

    private fun PaidSale.lineRecords(): List<SaleLineRecord> =
        lines.mapIndexed { position, line ->
            SaleLineRecord().apply {
                this.saleId = this@lineRecords.id.value
                this.position = position
                this.itemName = line.name.value
                this.priceCents = line.price.amount.cents
                this.quantity = line.quantity.value
            }
        }

    private fun SaleRecord.toSale(lines: List<SaleLineRecord>): Sale =
        Sale.hydrate(
            id = SaleId(id!!),
            eventId = EventId(eventId!!),
            lines = lines.map { it.toSaleLine() },
            cups = CupCount.hydrate(cups!!),
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents!!)),
            paymentMethod = PaymentMethod.valueOf(paymentMethod!!),
            paidAt = paidAt!!.toInstant(),
            cancelledAt = cancelledAt?.toInstant(),
        )

    private fun SaleLineRecord.toSaleLine(): SaleLine =
        SaleLine(MenuItemName.hydrate(itemName!!), Price.hydrate(Money.ofCents(priceCents!!)), Quantity.hydrate(quantity!!))
}
