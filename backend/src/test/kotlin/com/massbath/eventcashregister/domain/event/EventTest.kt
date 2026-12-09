package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.money.Money
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import java.time.LocalDate
import java.util.UUID

class EventTest {
    @Test
    fun `an event stored in preparation is read back in preparation`() {
        val event = storedVillageFair(EventStatus.IN_PREPARATION)

        assertThat(event).isInstanceOf(EventInPreparation::class.java)
        assertThat(event.status).isEqualTo(EventStatus.IN_PREPARATION)
    }

    @Test
    fun `an event stored with its stand open is read back open`() {
        val event = storedVillageFair(EventStatus.OPEN)

        assertThat(event).isInstanceOf(OpenEvent::class.java)
        assertThat(event.status).isEqualTo(EventStatus.OPEN)
    }

    private fun storedVillageFair(status: EventStatus): Event =
        Event.hydrate(
            id = EventId(UUID.randomUUID()),
            association = ourAssociation,
            name = EventName.hydrate("Village fair"),
            date = EventDate(LocalDate.of(2027, 6, 14)),
            cashFloat = CashFloat.hydrate(Money.ofCents(15_000)),
            accessCode = VolunteerAccessCode.hydrate("4821"),
            menu = Menu.empty(),
            cupDeposit = CupDeposit.hydrate(Money.ofCents(0)),
            paymentTerminal = PaymentTerminal.AVAILABLE,
            status = status,
            version = 0,
        )
}
