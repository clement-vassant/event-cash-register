package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.raise.either
import com.massbath.eventcashregister.domain.error.CupDepositError
import com.massbath.eventcashregister.domain.event.CupDeposit
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.money.Money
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
    operator fun invoke(request: SetTheCupDepositRequest): Either<CupDepositError, Unit> =
        either {
            val cupDeposit = CupDeposit.create(Money.ofCents(request.cupDepositCents)).bind()
            events.change(EventId(request.eventId)) { it.setTheCupDeposit(cupDeposit) }.bind()
        }
}
