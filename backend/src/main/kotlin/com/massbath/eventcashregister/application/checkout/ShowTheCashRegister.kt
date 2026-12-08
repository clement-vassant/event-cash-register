package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class ShowTheCashRegister(
    private val stands: StandRepository,
) {
    operator fun invoke(eventId: UUID): CashRegisterView = CashRegisterView.from(stands.getOpen(EventId(eventId)))
}
