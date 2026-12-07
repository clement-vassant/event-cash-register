package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.event.VolunteerDevice
import com.massbath.eventcashregister.domain.event.WrongAccessCodes
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock
import java.util.UUID

@PrimaryPort
class EnterTheCashRegister(
    private val events: EventRepository,
    private val wrongCodes: WrongAccessCodes,
    private val sessions: VolunteerSessions,
    private val clock: Clock,
) {
    operator fun invoke(
        eventId: UUID,
        typedCode: String,
        device: UUID,
    ): VolunteerSession {
        val event = events.getOpen(EventId(eventId))
        event.letInAVolunteer(typedCode, VolunteerDevice(device), wrongCodes, clock.instant())
        return sessions.open(event.id)
    }
}
