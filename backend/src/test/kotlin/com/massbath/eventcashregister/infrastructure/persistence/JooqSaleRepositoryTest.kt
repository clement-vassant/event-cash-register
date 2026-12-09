package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.CupCount
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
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
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.SALE
import com.massbath.eventcashregister.infrastructure.persistence.jooq.Tables.SALE_LINE
import org.jooq.DSLContext
import org.springframework.beans.factory.annotation.Autowired
import java.time.Instant
import java.util.UUID

class JooqSaleRepositoryTest :
    PostgresTest(),
    SaleRepositoryContract {
    @Autowired
    private lateinit var jooqEventRepository: JooqEventRepository

    @Autowired
    private lateinit var jooqSaleRepository: JooqSaleRepository

    @Autowired
    private lateinit var dsl: DSLContext

    override val events: EventRepository get() = jooqEventRepository
    override val sales: SaleRepository get() = jooqSaleRepository

    // The port only records: the rows are read back here, column by column, whatever the Java types jOOQ maps them to.
    override fun recordedSalesOf(event: EventId): List<Sale> =
        dsl
            .select(SALE.ID, SALE.CUPS, SALE.CUP_DEPOSIT_CENTS, SALE.PAYMENT_METHOD, SALE.PAID_AT, SALE.CANCELLED_AT)
            .from(SALE)
            .where(SALE.EVENT_ID.eq(event.value))
            .fetch()
            .map { row ->
                val id = row.get(SALE.ID, UUID::class.java)
                val paid =
                    PaidSale.hydrate(
                        id = SaleId(id),
                        eventId = event,
                        lines = linesOf(id),
                        cups = CupCount.hydrate(row.get(SALE.CUPS, Int::class.javaObjectType)),
                        cupDeposit = CupDeposit.hydrate(Money.ofCents(row.get(SALE.CUP_DEPOSIT_CENTS, Long::class.javaObjectType))),
                        paymentMethod = PaymentMethod.valueOf(row.get(SALE.PAYMENT_METHOD, String::class.java)),
                        paidAt = row.get(SALE.PAID_AT, Instant::class.java),
                    )
                val cancelledAt: Instant? = row.get(SALE.CANCELLED_AT, Instant::class.java)
                if (cancelledAt == null) paid else CancelledSale.hydrate(paid, cancelledAt)
            }

    private fun linesOf(sale: UUID): List<SaleLine> =
        dsl
            .select(SALE_LINE.ITEM_NAME, SALE_LINE.PRICE_CENTS, SALE_LINE.QUANTITY)
            .from(SALE_LINE)
            .where(SALE_LINE.SALE_ID.eq(sale))
            .orderBy(SALE_LINE.POSITION)
            .fetch()
            .map { row ->
                SaleLine(
                    name = MenuItemName.hydrate(row.get(SALE_LINE.ITEM_NAME, String::class.java)),
                    price = Price.hydrate(Money.ofCents(row.get(SALE_LINE.PRICE_CENTS, Long::class.javaObjectType))),
                    quantity = Quantity.hydrate(row.get(SALE_LINE.QUANTITY, Int::class.javaObjectType)),
                )
            }
}
