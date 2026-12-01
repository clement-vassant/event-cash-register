package com.massbath.eventcashregister.domain.event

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
        fun prepare(
            name: EventName,
            date: EventDate,
            cashFloat: CashFloat,
            accessCode: VolunteerAccessCode,
        ): EventInPreparation = EventInPreparation(EventId.generate(), name, date, cashFloat, accessCode, Menu.empty())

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
