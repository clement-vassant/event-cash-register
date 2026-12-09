package com.massbath.eventcashregister.application.checkout

import com.massbath.eventcashregister.domain.cupreturn.CupReturnId
import com.massbath.eventcashregister.domain.cupreturn.ReturnedCups
import com.massbath.eventcashregister.domain.event.EventId

data class ReturnCupsRequest(
    val eventId: EventId,
    val cupReturnId: CupReturnId,
    val cups: ReturnedCups,
)
