package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.money.Money
import java.time.LocalDate
import java.util.UUID

object EventFixtures {
    fun villageFairInPreparation(
        id: EventId = EventId(UUID.randomUUID()),
        name: String = "Village fair",
        date: LocalDate = LocalDate.of(2027, 6, 14),
        cashFloatCents: Long = 15_000,
        volunteerAccessCode: String = "4821",
        menu: Menu = Menu.empty(),
        version: Long = 0,
    ): EventInPreparation =
        EventInPreparation.hydrate(
            id = id,
            name = EventName.hydrate(name),
            date = EventDate(date),
            cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents)),
            accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode),
            menu = menu,
            version = version,
        )

    // No use case opens the bar before UC4: an open event can only be rebuilt as if reloaded.
    fun villageFairOpen(
        id: EventId = EventId(UUID.randomUUID()),
        menu: Menu,
        soldOut: Set<MenuItemId> = emptySet(),
        version: Long = 0,
    ): OpenEvent =
        OpenEvent.hydrate(
            id = id,
            name = EventName.hydrate("Village fair"),
            date = EventDate(LocalDate.of(2027, 6, 14)),
            cashFloat = CashFloat.hydrate(Money.ofCents(15_000)),
            accessCode = VolunteerAccessCode.hydrate("4821"),
            menu = menu,
            soldOut = soldOut,
            version = version,
        )

    // No use case closes the bar before UC10: a closed event can only be rebuilt as if reloaded.
    fun villageFairClosed(
        id: EventId = EventId(UUID.randomUUID()),
        menu: Menu,
        version: Long = 0,
    ): ClosedEvent =
        ClosedEvent.hydrate(
            id = id,
            name = EventName.hydrate("Village fair"),
            date = EventDate(LocalDate.of(2027, 6, 14)),
            cashFloat = CashFloat.hydrate(Money.ofCents(15_000)),
            accessCode = VolunteerAccessCode.hydrate("4821"),
            menu = menu,
            version = version,
        )
}
