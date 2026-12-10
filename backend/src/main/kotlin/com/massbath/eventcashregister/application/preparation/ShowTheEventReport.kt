package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.report.EventReport
import com.massbath.eventcashregister.domain.sale.SaleRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

@PrimaryPort
class ShowTheEventReport(
    private val events: EventRepository,
    private val sales: SaleRepository,
) {
    operator fun invoke(
        association: AssociationId,
        eventId: EventId,
    ): EventReportView {
        val event = events.getBy(eventId, association)
        val report = EventReport.of(event, sales.allOf(eventId))
        return EventReportView.from(report)
    }
}
