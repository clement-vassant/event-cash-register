package com.massbath.eventcashregister.infrastructure.persistence

import com.massbath.eventcashregister.application.preparation.EventQueryService
import com.massbath.eventcashregister.domain.event.EventRepository
import org.springframework.beans.factory.annotation.Autowired

class JooqEventQueryServiceTest :
    PostgresTest(),
    EventQueryServiceContract {
    @Autowired
    private lateinit var jooqEventRepository: JooqEventRepository

    @Autowired
    private lateinit var jooqEventQueryService: JooqEventQueryService

    override val events: EventRepository get() = jooqEventRepository
    override val queries: EventQueryService get() = jooqEventQueryService
}
