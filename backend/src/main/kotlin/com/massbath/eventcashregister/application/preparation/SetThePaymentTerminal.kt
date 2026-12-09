package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.PaymentTerminal
import org.jmolecules.architecture.hexagonal.PrimaryPort

data class SetThePaymentTerminalRequest(
    val eventId: EventId,
    val paymentTerminal: PaymentTerminal,
)

@PrimaryPort
class SetThePaymentTerminal(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        request: SetThePaymentTerminalRequest,
    ) {
        val event = events.getInPreparation(request.eventId, association)
        val changed = event.setThePaymentTerminal(request.paymentTerminal)
        events.save(changed)
    }
}
