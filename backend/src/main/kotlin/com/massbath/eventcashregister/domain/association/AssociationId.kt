package com.massbath.eventcashregister.domain.association

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

@JvmInline
value class AssociationId(
    val value: UUID,
) : Identifier
