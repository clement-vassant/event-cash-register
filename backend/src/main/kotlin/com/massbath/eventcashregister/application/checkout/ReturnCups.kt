package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.cupreturn.CupReturnRepository
import com.massbath.eventcashregister.domain.stand.StandRepository
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.time.Clock

@PrimaryPort
class ReturnCups(
    private val stands: StandRepository,
    private val cupReturns: CupReturnRepository,
    private val clock: Clock,
) {
    operator fun invoke(request: ReturnCupsRequest): CupReturnView {
        val stand = stands.getOpen(request.eventId)
        val returned = stand.returnCups(request.cupReturnId, request.cups, clock.instant())
        val recorded = cupReturns.find(request.cupReturnId)
        val cupReturn = recorded?.replayedBy(returned) ?: returned
        cupReturns.save(cupReturn)
        return CupReturnView.from(cupReturn)
    }
}
