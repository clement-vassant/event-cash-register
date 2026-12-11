package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject

/** How the stand of an event serves: its menu, its cup deposit and its payment terminal, frozen once the stand opens. */
@ValueObject
data class StandSetup(
    val menu: Menu,
    val cupDeposit: CupDeposit,
    val paymentTerminal: PaymentTerminal,
)
