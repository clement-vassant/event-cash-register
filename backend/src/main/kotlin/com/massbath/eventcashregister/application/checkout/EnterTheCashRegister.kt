package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.event.EventId
import com.massbath.eventcashregister.domain.stand.StandRepository
import com.massbath.eventcashregister.domain.stand.VolunteerDevice
import com.massbath.eventcashregister.domain.stand.WrongAccessCodes
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

data class EnterTheCashRegisterRequest(
    val eventId: EventId,
    val typedCode: String,
    val device: VolunteerDevice,
)

@PrimaryPort
class EnterTheCashRegister(
    private val stands: StandRepository,
    private val wrongCodes: WrongAccessCodes,
    private val sessions: VolunteerSessions,
    private val clock: Clock,
) {
    operator fun invoke(request: EnterTheCashRegisterRequest): VolunteerSession {
        val stand = stands.getOpen(request.eventId)
        stand.letInAVolunteer(request.typedCode, request.device, wrongCodes, clock.instant())
        return sessions.open(stand.id)
    }
}
