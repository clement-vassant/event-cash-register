package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort

@PrimaryPort
class ShowTheCashRegister(
    private val stands: StandRepository,
) {
    operator fun invoke(eventId: EventId): CashRegisterView = CashRegisterView.from(stands.getOpen(eventId))
}
