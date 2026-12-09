package com.massbath.eventcashregister.domain.cupreturn

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

/** Drawn by the phone before it asks for the refund, so that refunding the same returned cups again records them only once. */
@JvmInline
value class CupReturnId(
    val value: UUID,
) : Identifier
