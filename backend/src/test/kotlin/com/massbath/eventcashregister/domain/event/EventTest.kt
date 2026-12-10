package com.massbath.eventcashregister.domain.event

import com.massbath.eventcashregister.domain.association.AssociationFixtures.ourAssociation
import com.massbath.eventcashregister.domain.money.Money
import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.assertThatThrownBy
import org.junit.jupiter.api.Test
import java.time.Instant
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

    @Test
    fun `an event stored with its stand closed is read back closed, with the time its stand was closed at`() {
        val event = storedVillageFair(EventStatus.CLOSED, closedAt = Instant.parse("2027-06-13T21:10:00Z"))

        assertThat(event).isInstanceOf(ClosedEvent::class.java)
        assertThat(event.status).isEqualTo(EventStatus.CLOSED)
        assertThat((event as ClosedEvent).closedAt).isEqualTo(Instant.parse("2027-06-13T21:10:00Z"))
    }

    @Test
    fun `an event stored closed without the time its stand was closed at is not read back`() {
        assertThatThrownBy { storedVillageFair(EventStatus.CLOSED, closedAt = null) }.isInstanceOf(IllegalStateException::class.java)
    }

    private fun storedVillageFair(
        status: EventStatus,
        closedAt: Instant? = null,
    ): Event =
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
            closedAt = closedAt,
            version = 0,
        )
}
