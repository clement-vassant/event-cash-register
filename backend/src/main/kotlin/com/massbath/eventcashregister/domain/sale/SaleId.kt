package com.massbath.eventcashregister.domain.sale

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

/** Drawn by the phone before it asks for the payment, so that paying the same order again records it only once. */
@JvmInline
value class SaleId(
    val value: UUID,
) : Identifier
