package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.getOrElse
import arrow.core.raise.either
import arrow.core.raise.zipOrAccumulate
import com.massbath.eventcashregister.domain.error.EventPreparationError
import com.massbath.eventcashregister.domain.event.CashFloat
import com.massbath.eventcashregister.domain.event.EventDate
import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventInPreparation
import com.massbath.eventcashregister.domain.event.EventName
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.VolunteerAccessCode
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
    // Errors are accumulated rather than short-circuited, so that the form can flag every invalid field at once.
    operator fun invoke(request: PrepareAnEventRequest): Either<NonEmptyList<EventPreparationError>, EventId> =
        either {
            val event =
                zipOrAccumulate(
                    { EventName.create(request.name).bind() },
                    { CashFloat.create(Money.ofCents(request.cashFloatCents)).bind() },
                    { VolunteerAccessCode.create(request.volunteerAccessCode).bind() },
                ) { name, cashFloat, accessCode ->
                    EventInPreparation.prepare(name, EventDate(request.date), cashFloat, accessCode)
                }
            // A new event has a fresh id: no other organizer can have saved it already.
            events.save(event).getOrElse { error("Event ${event.id} was saved twice") }
            event.id
        }
}
