package com.massbath.eventcashregister.domain.organization

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

@JvmInline
value class OrganizationId(
    val value: UUID,
) : Identifier
