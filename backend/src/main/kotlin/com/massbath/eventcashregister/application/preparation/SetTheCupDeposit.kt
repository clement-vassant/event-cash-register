package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.organization.OrganizationId
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

data class SetTheCupDepositRequest(
    val eventId: UUID,
    val cupDepositCents: Long,
)

@PrimaryPort
class SetTheCupDeposit(
    private val events: EventRepository,
) {
    operator fun invoke(
        organization: OrganizationId,
        request: SetTheCupDepositRequest,
    ) {
        val event = events.getInPreparation(EventId(request.eventId), organization)
        val changed = event.setTheCupDeposit(Money.ofCents(request.cupDepositCents))
        events.save(changed)
    }
}
