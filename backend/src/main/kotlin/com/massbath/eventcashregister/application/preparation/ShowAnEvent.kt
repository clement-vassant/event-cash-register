package com.massbath.eventcashregister.application.preparation

import arrow.core.Either
import arrow.core.raise.either
import arrow.core.raise.ensureNotNull
import com.massbath.eventcashregister.domain.error.EventLookupError
import com.massbath.eventcashregister.domain.error.EventNotFound
import org.jmolecules.architecture.hexagonal.PrimaryPort
import java.util.UUID

@PrimaryPort
class ShowAnEvent(
    private val queries: EventQueryService,
) {
    operator fun invoke(id: UUID): Either<EventLookupError, EventView> =
        either {
            ensureNotNull(queries.findEvent(id)) { EventNotFound }
        }
}
