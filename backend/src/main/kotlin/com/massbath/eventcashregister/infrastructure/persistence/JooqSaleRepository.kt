package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.error.SaleAlreadyRecorded
import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.MenuItemName
import com.massbath.eventcashregister.domain.event.Price
import com.massbath.eventcashregister.domain.event.Quantity
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.sale.PaymentMethod
import com.massbath.eventcashregister.domain.sale.Sale
import com.massbath.eventcashregister.domain.sale.SaleId
import com.massbath.eventcashregister.domain.sale.SaleLine
import com.massbath.eventcashregister.domain.sale.SaleRepository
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
    override fun save(sale: Sale) {
        dsl.transaction { configuration ->
            val tx = configuration.dsl()
            // A replay running at the same time waits on the primary key until the first insert commits, then inserts nothing:
            // the sale it reads next is the committed one, lines included.
            val inserted =
                tx
                    .insertInto(SALE)
                    .set(sale.toRecord())
                    .onConflictDoNothing()
                    .execute()
            if (inserted == 1) {
                tx.batchInsert(sale.lineRecords()).execute()
            } else if (!tx.recordedSale(sale.id).isSamePaymentAs(sale)) {
                throw SaleAlreadyRecorded()
            }
        }
    }

    private fun DSLContext.recordedSale(id: SaleId): Sale {
        val record = selectFrom(SALE).where(SALE.ID.eq(id.value)).fetchSingle()
        val lines =
            selectFrom(SALE_LINE)
                .where(SALE_LINE.SALE_ID.eq(id.value))
                .orderBy(SALE_LINE.POSITION)
                .fetch()
        return record.toSale(lines)
    }

    private fun Sale.toRecord(): SaleRecord =
        SaleRecord().apply {
            this.id = this@toRecord.id.value
            this.eventId = this@toRecord.eventId.value
            this.cups = this@toRecord.cups.value
            this.cupDepositCents = cupDeposit.amount.cents
            this.paymentMethod = this@toRecord.paymentMethod.name
            this.paidAt = this@toRecord.paidAt.atOffset(ZoneOffset.UTC)
        }

    private fun Sale.lineRecords(): List<SaleLineRecord> =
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
        )

    private fun SaleLineRecord.toSaleLine(): SaleLine =
        SaleLine(MenuItemName.hydrate(itemName!!), Price.hydrate(Money.ofCents(priceCents!!)), Quantity.hydrate(quantity!!))
}
