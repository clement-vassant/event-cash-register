package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventRepository
import com.massbath.eventcashregister.domain.stand.StandRepository

class InMemoryStandRepositoryTest : StandRepositoryContract {
    private val inMemoryEvents = InMemoryEventRepository()

    override val events: EventRepository = inMemoryEvents
    override val stands: StandRepository = InMemoryStandRepository(inMemoryEvents)
}
