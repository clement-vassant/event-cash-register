package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.LocalDate

data class PrepareAnEventRequest(
    val name: String,
    val date: LocalDate,
    val cashFloatCents: Long,
    val volunteerAccessCode: String,
)

@PrimaryPort
class PrepareAnEvent(
    private val events: EventRepository,
) {
    operator fun invoke(
        association: AssociationId,
        request: PrepareAnEventRequest,
    ): EventId {
        val event =
            EventInPreparation.prepare(
                association,
                request.name,
                EventDate(request.date),
                Money.ofCents(request.cashFloatCents),
                request.volunteerAccessCode,
            )
        events.save(event)
        return event.id
    }
}
