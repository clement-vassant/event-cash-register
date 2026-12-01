package com.massbath.eventcashregister.domain.event

import org.jmolecules.ddd.annotation.ValueObject
import java.time.LocalDate

@ValueObject
@JvmInline
value class EventDate(
    val value: LocalDate,
)
