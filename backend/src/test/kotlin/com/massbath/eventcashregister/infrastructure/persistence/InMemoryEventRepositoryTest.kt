package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.domain.event.EventRepository

class InMemoryEventRepositoryTest : EventRepositoryContract {
    override val events: EventRepository = InMemoryEventRepository()
}
