package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.architecture.hexagonal.PrimaryPort

data class SetTheCupDepositRequest(
    val eventId: EventId,
    val cupDepositCents: Long,
)

@PrimaryPort
class SetTheCupDeposit(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        request: SetTheCupDepositRequest,
    ) {
        val event = events.getInPreparation(request.eventId, association)
        val changed = event.setTheCupDeposit(Money.ofCents(request.cupDepositCents))
        events.save(changed)
    }
}
