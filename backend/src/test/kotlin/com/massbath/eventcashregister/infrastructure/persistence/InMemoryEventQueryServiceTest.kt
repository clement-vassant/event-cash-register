package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.event.EventRepository

class InMemoryEventQueryServiceTest : EventQueryServiceContract {
    private val repository = InMemoryEventRepository()

    override val events: EventRepository = repository
    override val queries: EventQueryService = InMemoryEventQueryService(repository)
}
