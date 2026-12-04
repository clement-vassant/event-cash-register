package com.massbath.eventcashregister.application.preparation

import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.organization.OrganizationId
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
        organization: OrganizationId,
        request: PrepareAnEventRequest,
    ): EventId {
        val event =
            EventInPreparation.prepare(
                organization,
                request.name,
                EventDate(request.date),
                Money.ofCents(request.cashFloatCents),
                request.volunteerAccessCode,
            )
        events.save(event)
        return event.id
    }
}
