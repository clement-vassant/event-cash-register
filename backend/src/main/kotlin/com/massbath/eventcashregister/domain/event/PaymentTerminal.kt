package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject

/** Whether the stand of the event has a payment terminal, whatever its brand: without one, it takes cash only. */
@ValueObject
enum class PaymentTerminal {
    AVAILABLE,
    NONE,
    ;

    fun takesCardPayments(): Boolean = this == AVAILABLE
}
