package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class ShowTheCashRegister(
    private val events: EventRepository,
) {
    operator fun invoke(eventId: UUID): CashRegisterView = CashRegisterView.from(events.getOpen(EventId(eventId)))
}
