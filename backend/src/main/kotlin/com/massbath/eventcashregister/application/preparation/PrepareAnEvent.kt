package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.NonEmptyList
import com.massbath.eventcashregister.domain.error.EventPreparationError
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
    operator fun invoke(request: PrepareAnEventRequest): Either<NonEmptyList<EventPreparationError>, EventId> =
        EventInPreparation
            .prepare(request.name, EventDate(request.date), Money.ofCents(request.cashFloatCents), request.volunteerAccessCode)
            // A newly prepared event has a fresh id: its save cannot meet a change made meanwhile.
            .onRight(events::save)
            .map { it.id }
}
