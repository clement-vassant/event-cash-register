package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.util.UUID

/** The phone a volunteer types the access code on, known by an id the front draws once and keeps. */
@ValueObject
@JvmInline
value class VolunteerDevice(
    val value: UUID,
)
