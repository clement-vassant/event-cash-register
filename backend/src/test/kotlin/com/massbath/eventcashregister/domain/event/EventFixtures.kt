package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.money.Money
import com.massbath.eventcashregister.domain.organization.OrganizationFixtures.ourOrganization
import com.massbath.eventcashregister.domain.organization.OrganizationId
import java.time.LocalDate
import java.util.UUID

object EventFixtures {
    fun villageFairInPreparation(
        id: EventId = EventId(UUID.randomUUID()),
        organization: OrganizationId = ourOrganization,
        name: String = "Village fair",
        date: LocalDate = LocalDate.of(2027, 6, 14),
        cashFloatCents: Long = 15_000,
        volunteerAccessCode: String = "4821",
        menu: Menu = Menu.empty(),
        cupDepositCents: Long = 0,
        version: Long = 0,
    ): EventInPreparation =
        EventInPreparation.hydrate(
            id = id,
            organization = organization,
            name = EventName.hydrate(name),
            date = EventDate(date),
            cashFloat = CashFloat.hydrate(Money.ofCents(cashFloatCents)),
            accessCode = VolunteerAccessCode.hydrate(volunteerAccessCode),
            menu = menu,
            cupDeposit = CupDeposit.hydrate(Money.ofCents(cupDepositCents)),
            version = version,
        )
}
