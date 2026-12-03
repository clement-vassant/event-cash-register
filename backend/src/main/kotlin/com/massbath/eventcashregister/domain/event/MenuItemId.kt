package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.types.Identifier
import java.util.UUID

@JvmInline
value class MenuItemId(
    val value: UUID,
) : Identifier {
    companion object {
        fun generate(): MenuItemId = MenuItemId(UUID.randomUUID())
    }
}
