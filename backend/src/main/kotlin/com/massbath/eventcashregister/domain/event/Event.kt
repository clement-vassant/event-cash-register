package com.massbath.eventcashregister.domain.event

import arrow.core.Either
import arrow.core.NonEmptyList
import arrow.core.raise.either
import arrow.core.raise.zipOrAccumulate
import com.massbath.eventcashregister.domain.error.EventPreparationError
import com.massbath.eventcashregister.domain.money.Money
import org.jmolecules.ddd.annotation.AggregateRoot
import org.jmolecules.ddd.annotation.Identity

@AggregateRoot
sealed interface Event {
    @get:Identity
    val id: EventId
}

@AggregateRoot
@ConsistentCopyVisibility
data class EventInPreparation private constructor(
    @field:Identity override val id: EventId,
    val name: EventName,
    val date: EventDate,
    val cashFloat: CashFloat,
    val accessCode: VolunteerAccessCode,
    val menu: Menu,
) : Event {
    companion object {
        // Every refusal is reported at once, so that the organizer can fix the whole form in one go.
        fun prepare(
            name: String,
            date: EventDate,
            cashFloat: Money,
            accessCode: String,
        ): Either<NonEmptyList<EventPreparationError>, EventInPreparation> =
            either {
                zipOrAccumulate(
                    { EventName.create(name).bind() },
                    { CashFloat.create(cashFloat).bind() },
                    { VolunteerAccessCode.create(accessCode).bind() },
                ) { validName, validCashFloat, validAccessCode ->
                    EventInPreparation(EventId.generate(), validName, date, validCashFloat, validAccessCode, Menu.empty())
                }
            }

        fun hydrate(
            id: EventId,
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
            menu: Menu,
        ): EventInPreparation = EventInPreparation(id, name, date, cashFloat, accessCode, menu)
    }
}
