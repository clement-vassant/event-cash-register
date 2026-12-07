package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.StandRepository
import com.massbath.eventcashregister.domain.stand.VolunteerDevice
import com.massbath.eventcashregister.domain.stand.WrongAccessCodes
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock
import java.util.UUID

@PrimaryPort
class EnterTheCashRegister(
    private val stands: StandRepository,
    private val wrongCodes: WrongAccessCodes,
    private val sessions: VolunteerSessions,
    private val clock: Clock,
) {
    operator fun invoke(
        eventId: UUID,
        typedCode: String,
        device: UUID,
    ): VolunteerSession {
        val stand = stands.getOpen(EventId(eventId))
        stand.letInAVolunteer(typedCode, VolunteerDevice(device), wrongCodes, clock.instant())
        return sessions.open(stand.id)
    }
}
