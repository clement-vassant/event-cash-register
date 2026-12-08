package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class EnterTheCashRegister(
    private val stands: StandRepository,
    private val sessions: VolunteerSessions,
) {
    operator fun invoke(
        eventId: UUID,
        typedCode: String,
    ): VolunteerSession {
        val stand = stands.getOpen(EventId(eventId))
        stand.letInAVolunteer(typedCode)
        return sessions.open(stand.id)
    }
}
