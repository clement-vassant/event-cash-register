package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.association.AssociationId
import com.massbath.eventcashregister.domain.money.Money
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

object EventFixtures {
    fun villageFairInPreparation(
        id: EventId = EventId(UUID.randomUUID()),
        association: AssociationId = ourAssociation,
        name: String = "Village fair",
        date: LocalDate = LocalDate.of(2027, 6, 14),
        cashFloatCents: Long = 15_000,
        volunteerAccessCode: String = "4821",
        menu: Menu = Menu.empty(),
        cupDepositCents: Long = 0,
        paymentTerminal: PaymentTerminal = PaymentTerminal.AVAILABLE,
        version: Long = 0,
    ): EventInPreparation =
        Event.hydrate(
            id = id,
            association = association,
            name = EventName.hydrate(name),
            date = EventDate(date),
            cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents)),
            accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode),
            menu = menu,
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents)),
            paymentTerminal = paymentTerminal,
            status = EventStatus.IN_PREPARATION,
            closedAt = null,
            version = version,
        ) as EventInPreparation
}

/** Saves [event] as prepared, then with its stand open: the repository only takes each version of an event after the previous one. */
fun EventRepository.saveWithItsStandOpen(event: EventInPreparation): OpenEvent {
    save(event)
    return event.openTheStand().also(::save)
}

/** Saves [event] as prepared, with its stand open, then with its stand closed at [closedAt]. */
fun EventRepository.saveWithItsStandClosed(
    event: EventInPreparation,
    closedAt: Instant = Instant.parse("2027-06-13T21:10:00Z"),
): ClosedEvent = saveWithItsStandOpen(event).closeTheStand(closedAt).also(::save)
